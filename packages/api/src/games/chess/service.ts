import { randomInt, randomUUID } from "node:crypto";
import type { BotFillPolicy, DeadlineKey } from "@repo/match-core";
import { createKeyedWindowLimiter, type KeyedWindowLimiter } from "../match/rate-limit";
import { applyBotMove, applyDue, type BotChooser, defaultBotChooser } from "./bot-play";
import { hasBot, seatPublicId } from "./bot-seat";
import { applyMoveClock } from "./clock";
import {
  CHAT_PHRASES,
  type ChessAccountKind,
  type ChessChatPhrase,
  type ChessColor,
  type ChessLimits,
  type ChessMatchEvent,
  type ChessMatchRecord,
  type ChessMatchWire,
  type ChessProfileWire,
  type ChessRoomWire,
  type ChessTicketWire,
  type ChessTimeControl,
  type ChessTrainingLeaderboardWire,
  type ChessTrainingResultWire,
  DEFAULT_CHESS_LIMITS,
  DELETED_PLAYER_NICKNAME,
  DELETED_PLAYER_UID_PREFIX,
  MAX_CHAT_PER_PLAYER,
} from "./contracts";
import { makeCreateGuard } from "./create-guard";
import { botMoveDueMs, chessBotFillPolicy } from "./deadlines";
import { ChessError } from "./errors";
import { colorOf, colorToMove, otherColor, parseUci, plyOf, replay } from "./game-ops";
import {
  type CreateGuard,
  cancelWaitingTicket,
  createRoom,
  createTicket,
  expireRoomIfDue,
  expireTicketIfDue,
  IdempotencyRaceError,
  joinRoom,
  type LobbyEnv,
  pairOrFill,
} from "./lobby";
import {
  applyTimeout,
  commitMove,
  emit,
  endMatch,
  ensurePlayer,
  newCtx,
  type OpCtx,
  persist,
  startMatch,
  winnerResult,
} from "./match-ops";
import { type ChessEventPublisher, NullChessEventPublisher } from "./publisher";
import { type AdvanceOutcome, advanceSubject, type SweepResult, sweepAll } from "./service-sweep";
import { type ChessStore, type ChessTx, NicknameTakenError } from "./store";
import { flushEffects, trackTouches } from "./tracking";
import { type DailySubmission, dailyLeaderboard, submitDaily } from "./training";
import { isValidUsername, parseUsername, usernameTaken } from "./username";
import { fitUsername } from "./username-fit";
import { type MoveInput, normalizeRoomCode } from "./validation";
import { matchToWire, profileToWire, roomToWire, ticketToWire } from "./view";

export interface ChessServiceOptions {
  store: ChessStore;
  /** Epoch ms; tests inject a fake clock. */
  now?: () => number;
  publisher?: ChessEventPublisher;
  /** Uniform number in [0, 1); tests inject a deterministic one. */
  random?: () => number;
  newId?: () => string;
  /** Absolute URL a room invite code is appended to as `?room=CODE`. */
  inviteBaseUrl?: string | null;
  /** Per-player caps on active quick matches and open rooms. */
  limits?: ChessLimits;
  /** When a waiting unrated ticket is completed with a server bot. Default: the env-driven policy. */
  botFillPolicy?: BotFillPolicy;
  /** Picks the bot's moves. Default: the in-process engine with a 250 ms budget. */
  botChooser?: BotChooser;
  /** Per-player cap on tickets and rooms created per window. Default: 10 per minute each. */
  createLimiter?: KeyedWindowLimiter;
}

export interface MoveOutcome {
  match: ChessMatchWire;
  /** True when `clientMoveId` was already applied; nothing changed. */
  duplicate: boolean;
}

export type { SweepResult };

/** Creating tickets and rooms is limited per player to this many a minute (each kind). */
const CREATES_PER_MINUTE = 10;

/** Returned by a transaction body that committed state and then wants `ctx.deferred` raised. */
const DEFER = Symbol("defer");
type Deferred = typeof DEFER;

const MAX_DRAW_OFFERS = 5;

/**
 * Server-authoritative chess. Every public method is one transaction: it locks
 * the rows it touches, applies lazy timeouts, validates with chess-core, writes
 * the new state and its `match_events` rows, and only then (after commit)
 * hands the new events to the publisher.
 */
export class ChessService {
  private readonly store: ChessStore;
  private readonly now: () => number;
  private readonly publisher: ChessEventPublisher;
  private readonly lobby: LobbyEnv;
  private readonly inviteBaseUrl: string | null;
  private readonly limits: ChessLimits;
  private readonly botFillPolicy: BotFillPolicy;
  private readonly choose: BotChooser;
  private readonly createLimiter: KeyedWindowLimiter;

  constructor(options: ChessServiceOptions) {
    this.store = options.store;
    this.now = options.now ?? Date.now;
    this.publisher = options.publisher ?? new NullChessEventPublisher();
    this.lobby = {
      random: options.random ?? (() => randomInt(0, 2 ** 30) / 2 ** 30),
      newId: options.newId ?? randomUUID,
    };
    this.inviteBaseUrl = options.inviteBaseUrl ?? null;
    this.limits = options.limits ?? DEFAULT_CHESS_LIMITS;
    this.botFillPolicy = options.botFillPolicy ?? chessBotFillPolicy();
    this.choose = options.botChooser ?? defaultBotChooser;
    this.createLimiter =
      options.createLimiter ?? createKeyedWindowLimiter(CREATES_PER_MINUTE, 60_000);
  }

  // ---- harness -----------------------------------------------------------

  /**
   * One transaction. Throwing inside `body` rolls everything back; returning
   * `DEFER` commits and then raises `ctx.deferred` (used when a lazy timeout
   * must persist even though the request itself fails).
   */
  private async run<T>(body: (tx: ChessTx, ctx: OpCtx) => Promise<T | Deferred>): Promise<T> {
    const ctx = newCtx(this.now());
    const value = await this.store.transact(async (raw) => {
      const result = await body(trackTouches(raw, ctx), ctx);
      // Deadline rows and telemetry commit with the change that caused them.
      await flushEffects(raw, ctx, this.botFillPolicy);
      return result;
    });
    await this.publish(ctx.events);
    if (value === DEFER) {
      throw ctx.deferred ?? new ChessError(503, "chess_unavailable", "Request could not complete");
    }
    return value;
  }

  private async publish(events: readonly ChessMatchEvent[]): Promise<void> {
    const byMatch = new Map<string, ChessMatchEvent[]>();
    for (const event of events) {
      byMatch.set(event.matchId, [...(byMatch.get(event.matchId) ?? []), event]);
    }
    for (const [matchId, batch] of Array.from(byMatch.entries())) {
      try {
        await this.publisher.publish(matchId, batch);
      } catch (error) {
        // Postgres is the source of truth; clients replay missed events.
        console.error(
          JSON.stringify({
            event: "chess_publish_failed",
            matchId,
            message: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    }
  }

  private async loadMatch(tx: ChessTx, id: string): Promise<ChessMatchRecord> {
    const match = await tx.getMatch(id);
    if (!match) throw new ChessError(404, "chess_match_not_found", "Match not found");
    return match;
  }

  private requireColor(match: ChessMatchRecord, uid: string): ChessColor {
    const color = colorOf(match, uid);
    if (!color)
      throw new ChessError(403, "chess_not_a_player", "You are not a player of this match");
    return color;
  }

  /** Marks the request as failed with 409 (after commit), carrying the current state. */
  private async notActive(
    tx: ChessTx,
    ctx: OpCtx,
    match: ChessMatchRecord,
    uid: string,
  ): Promise<Deferred> {
    ctx.deferred = new ChessError(409, "chess_match_not_active", "The match is over", {
      match: await matchToWire(tx, ctx, match, uid),
    });
    return DEFER;
  }

  /** Loads the match, requires membership and applies the lazy timeout. */
  private async loadForAction(
    tx: ChessTx,
    ctx: OpCtx,
    id: string,
    uid: string,
  ): Promise<{ match: ChessMatchRecord; color: ChessColor }> {
    const match = await this.loadMatch(tx, id);
    const color = this.requireColor(match, uid);
    await applyDue(tx, ctx, match, this.choose);
    return { match, color };
  }

  // ---- profile -----------------------------------------------------------

  /**
   * The profile, created on first sight. With `kind` (the account the token belongs to) the
   * username is first brought in line with it: a guest gets the `guest_` prefix, a linked account
   * loses it (so saving with Google drops the prefix by itself), legacy names with spaces or odd
   * characters are cleaned, and a name that is taken gets the smallest free number appended.
   */
  getProfile(uid: string, kind?: ChessAccountKind): Promise<ChessProfileWire> {
    return this.run(async (tx, ctx) => {
      const player = await ensurePlayer(tx, ctx, uid, kind ?? null);
      if (kind === undefined || isValidUsername(player.nickname, kind)) {
        return profileToWire(player);
      }
      const nickname = await fitUsername(tx, ctx, uid, player.nickname, kind);
      return profileToWire({ ...player, nickname });
    });
  }

  /** Sets the username (`nickname` in the body); `kind` decides the guest prefix rule. */
  async setNickname(
    uid: string,
    body: Record<string, unknown>,
    kind: ChessAccountKind = "other",
  ): Promise<ChessProfileWire> {
    const nickname = parseUsername(body, kind);
    return this.run(async (tx, ctx) => {
      await ensurePlayer(tx, ctx, uid, kind);
      if (await tx.isNicknameTaken(nickname, uid)) throw usernameTaken();
      try {
        await tx.updatePlayer(uid, { nickname }, ctx.now);
      } catch (error) {
        if (error instanceof NicknameTakenError) throw usernameTaken();
        throw error;
      }
      return profileToWire(await ensurePlayer(tx, ctx, uid));
    });
  }

  /**
   * Chess half of account deletion, one transaction and idempotent. Resigns every active
   * match (the opponent wins normally and is notified through the publisher), cancels open
   * tickets and rooms, then re-keys the player to a throwaway uid named "Deleted player" so
   * opponents' history still reads and nothing links back to the real uid. Never fails for
   * an unknown player.
   */
  deleteAccount(uid: string): Promise<void> {
    return this.run(async (tx, ctx) => {
      // Each pass resigns what is active now; a match locked by a concurrent move is
      // re-listed on the next pass. Bounded so a pathological backlog cannot loop forever.
      for (let pass = 0; pass < 5; pass++) {
        const active = await tx.listActiveMatchesFor(uid, 50);
        if (active.length === 0) break;
        for (const listed of active) {
          const match = await tx.getMatch(listed.id);
          if (match?.status !== "active") continue;
          const color = colorOf(match, uid);
          if (!color) continue;
          await applyDue(tx, ctx, match, this.choose);
          if (match.status !== "active") continue;
          await endMatch(tx, ctx, match, {
            status: "finished",
            result: winnerResult(otherColor(color)),
            reason: "resign",
          });
        }
      }
      await tx.deleteTrainingFor(uid);
      for (const ticket of await tx.listWaitingTicketsFor(uid)) {
        await cancelWaitingTicket(tx, ctx, ticket);
      }
      for (const room of await tx.listOpenRoomsFor(uid)) {
        await tx.updateRoom(room.code, { status: "cancelled" });
      }
      if (await tx.getPlayer(uid)) {
        const anonymousUid = `${DELETED_PLAYER_UID_PREFIX}${this.lobby.newId()}`;
        await tx.anonymisePlayer(uid, anonymousUid, DELETED_PLAYER_NICKNAME, ctx.now);
      }
    });
  }

  // ---- memory training: Daily challenge ----------------------------------

  /** Scores the caller's Daily attempt on the server; the first one per day wins (409 after). */
  submitDailyTraining(
    uid: string,
    kind: ChessAccountKind | null,
    input: DailySubmission,
  ): Promise<ChessTrainingResultWire> {
    return this.run((tx, ctx) => submitDaily(tx, ctx, uid, kind, input));
  }

  /** The day's best attempts, plus the caller's own result when `uid` is given. */
  dailyTrainingLeaderboard(
    uid: string | null,
    date: string,
    limit: number,
  ): Promise<ChessTrainingLeaderboardWire> {
    return this.run((tx) => dailyLeaderboard(tx, uid, date, limit));
  }

  // ---- rooms -------------------------------------------------------------

  private createGuard(kind: "ticket" | "room", uid: string): CreateGuard {
    return makeCreateGuard({
      kind,
      uid,
      limiter: this.createLimiter,
      now: this.now,
      settle: (tx, ctx, match) => applyDue(tx, ctx, match, this.choose),
    });
  }

  /** Runs a create; a request that lost the idempotency-key race runs again and finds the winner. */
  private async createOnce<T>(create: () => Promise<T>): Promise<T> {
    try {
      return await create();
    } catch (error) {
      if (!(error instanceof IdempotencyRaceError)) throw error;
      return create();
    }
  }

  async createRoom(
    uid: string,
    input: ChessTimeControl & {
      rated: boolean;
      hostColor: "white" | "black" | "random";
      /** Makes a retried create return the same room. */
      idempotencyKey?: string | null;
    },
  ): Promise<ChessRoomWire> {
    const full = { ...input, idempotencyKey: input.idempotencyKey ?? null };
    return this.createOnce(() =>
      this.run(async (tx, ctx) =>
        roomToWire(
          tx,
          ctx,
          await createRoom(
            tx,
            ctx,
            this.lobby,
            uid,
            full,
            this.limits,
            this.createGuard("room", uid),
          ),
          this.inviteBaseUrl,
        ),
      ),
    );
  }

  async getRoom(code: string): Promise<ChessRoomWire> {
    const normalized = normalizeRoomCode(code);
    return this.run(async (tx, ctx) => {
      const found = await tx.getRoom(normalized);
      if (!found) throw new ChessError(404, "chess_room_not_found", "Room not found");
      return roomToWire(tx, ctx, await expireRoomIfDue(tx, ctx, found), this.inviteBaseUrl);
    });
  }

  async joinRoom(
    uid: string,
    code: string,
  ): Promise<{ room: ChessRoomWire; match: ChessMatchWire }> {
    const normalized = normalizeRoomCode(code);
    return this.run(async (tx, ctx) => {
      const found = await tx.getRoom(normalized);
      if (!found) throw new ChessError(404, "chess_room_not_found", "Room not found");
      const room = await expireRoomIfDue(tx, ctx, found);
      if (room.status !== "open") {
        ctx.deferred = new ChessError(409, "chess_room_unavailable", `Room is ${room.status}`);
        return DEFER;
      }
      const joined = await joinRoom(tx, ctx, this.lobby, room, uid);
      return {
        room: await roomToWire(tx, ctx, joined.room, this.inviteBaseUrl),
        match: await matchToWire(tx, ctx, joined.match, uid),
      };
    });
  }

  async cancelRoom(uid: string, code: string): Promise<ChessRoomWire> {
    const normalized = normalizeRoomCode(code);
    return this.run(async (tx, ctx) => {
      const found = await tx.getRoom(normalized);
      if (!found) throw new ChessError(404, "chess_room_not_found", "Room not found");
      if (found.hostUid !== uid) {
        throw new ChessError(403, "chess_not_a_player", "Only the host can cancel a room");
      }
      let room = await expireRoomIfDue(tx, ctx, found);
      if (room.status === "open") {
        await tx.updateRoom(room.code, { status: "cancelled" });
        room = { ...room, status: "cancelled" };
      }
      return roomToWire(tx, ctx, room, this.inviteBaseUrl);
    });
  }

  // ---- quick match -------------------------------------------------------

  async createTicket(
    uid: string,
    input: ChessTimeControl & {
      rated: boolean;
      /** Makes a retried create return the same ticket. */
      idempotencyKey?: string | null;
    },
  ): Promise<ChessTicketWire> {
    const full = { ...input, idempotencyKey: input.idempotencyKey ?? null };
    return this.createOnce(() =>
      this.run(async (tx, ctx) => {
        const guard = this.createGuard("ticket", uid);
        const stored = await createTicket(tx, ctx, this.lobby, uid, full, this.limits, guard);
        // A replay may return a ticket that has outlived its TTL: it expires, it is not paired.
        const created = await expireTicketIfDue(tx, ctx, stored);
        const { ticket } = await pairOrFill(tx, ctx, this.lobby, created, this.botFillPolicy);
        return ticketToWire(ticket, ctx.now.getTime());
      }),
    );
  }

  getTicket(uid: string, id: string): Promise<ChessTicketWire> {
    return this.run(async (tx, ctx) => {
      const found = await tx.getTicket(id);
      if (!found || found.uid !== uid) {
        throw new ChessError(404, "chess_ticket_not_found", "Ticket not found");
      }
      const live = await expireTicketIfDue(tx, ctx, found);
      const { ticket } = await pairOrFill(tx, ctx, this.lobby, live, this.botFillPolicy);
      return ticketToWire(ticket, ctx.now.getTime());
    });
  }

  cancelTicket(uid: string, id: string): Promise<ChessTicketWire> {
    return this.run(async (tx, ctx) => {
      const found = await tx.getTicket(id);
      if (!found || found.uid !== uid) {
        throw new ChessError(404, "chess_ticket_not_found", "Ticket not found");
      }
      if (found.status === "matched") {
        throw new ChessError(409, "chess_ticket_not_cancellable", "The ticket already matched", {
          matchId: found.matchId,
        });
      }
      if (found.status === "waiting") {
        return ticketToWire(await cancelWaitingTicket(tx, ctx, found), ctx.now.getTime());
      }
      return ticketToWire(found, ctx.now.getTime());
    });
  }

  // ---- reads -------------------------------------------------------------

  getMatch(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match } = await this.loadForAction(tx, ctx, id, uid);
      return matchToWire(tx, ctx, match, uid);
    });
  }

  /** Events after `afterSeq` (replay for reconnecting clients), at most `limit`. */
  getEvents(uid: string, id: string, afterSeq: number, limit = 200): Promise<ChessMatchEvent[]> {
    return this.run(async (tx, ctx) => {
      await this.loadForAction(tx, ctx, id, uid);
      return tx.listEvents(id, afterSeq, Math.min(Math.max(limit, 1), 500));
    });
  }

  listActive(uid: string): Promise<ChessMatchWire[]> {
    return this.run(async (tx, ctx) => {
      const out: ChessMatchWire[] = [];
      for (const listed of await tx.listActiveMatchesFor(uid, 20)) {
        // Re-read under the row lock before a possible timeout transition.
        const match = (await tx.getMatch(listed.id)) ?? listed;
        await applyDue(tx, ctx, match, this.choose);
        if (match.status === "active") out.push(await matchToWire(tx, ctx, match, uid));
      }
      return out;
    });
  }

  // ---- moves -------------------------------------------------------------

  submitMove(uid: string, matchId: string, input: MoveInput): Promise<MoveOutcome> {
    return this.run(async (tx, ctx) => {
      const match = await this.loadMatch(tx, matchId);
      const color = this.requireColor(match, uid);
      if (await tx.findEventByClientId(matchId, input.clientMoveId)) {
        return { match: await matchToWire(tx, ctx, match, uid), duplicate: true };
      }
      const ply = plyOf(match);
      // The bot's reply, if its think time has passed, happened before this move arrived.
      if (hasBot(match)) await applyBotMove(tx, ctx, match, this.choose);
      // Before both sides moved the deadline is the first-move window: no lag credit applies.
      if (ply < 2) await applyTimeout(tx, ctx, match);
      if (match.status !== "active") return this.notActive(tx, ctx, match, uid);
      if (input.expectedSeq !== match.seq) {
        throw new ChessError(409, "chess_stale_seq", "The match changed; refresh and retry", {
          match: await matchToWire(tx, ctx, match, uid),
        });
      }
      if (colorToMove(match) !== color) {
        throw new ChessError(409, "chess_not_your_turn", "It is not your turn");
      }
      const game = replay(match);
      const move = parseUci(game, input.uci);
      if (!move) throw new ChessError(400, "chess_illegal_move", `Illegal move ${input.uci}`);

      const clock = applyMoveClock(
        {
          baseSeconds: match.baseSeconds,
          incrementSeconds: match.incrementSeconds,
          ply,
          mover: color === "white" ? match.whiteMs : match.blackMs,
          turnStartedAt: match.turnStartedAt.getTime(),
        },
        ctx.now.getTime(),
        input.thinkMs,
      );
      if (clock.flagged) {
        // The lag credit could not save the mover: flag them now.
        match.deadlineAt = ctx.now;
        await applyTimeout(tx, ctx, match);
        return this.notActive(tx, ctx, match, uid);
      }

      const played = game.play(move);
      if (!played.ok) throw new ChessError(400, "chess_illegal_move", `Illegal move ${input.uci}`);
      await commitMove(tx, ctx, match, {
        uid,
        color,
        uci: input.uci,
        ply,
        game,
        entry: played.entry,
        remainingMs: clock.remainingMs,
        clientId: input.clientMoveId,
      });
      return { match: await matchToWire(tx, ctx, match, uid), duplicate: false };
    });
  }

  // ---- resign / abort / timeout -----------------------------------------

  resign(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match, color } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status !== "active") return this.notActive(tx, ctx, match, uid);
      await endMatch(tx, ctx, match, {
        status: "finished",
        result: winnerResult(otherColor(color)),
        reason: "resign",
      });
      return matchToWire(tx, ctx, match, uid);
    });
  }

  abort(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status !== "active") return this.notActive(tx, ctx, match, uid);
      if (plyOf(match) >= 2) {
        throw new ChessError(409, "chess_abort_not_allowed", "Both players moved; resign instead");
      }
      await endMatch(tx, ctx, match, { status: "aborted", result: null, reason: "aborted" });
      return matchToWire(tx, ctx, match, uid);
    });
  }

  /** The lazy check already ends a timed-out match; this reports it, or refuses while time remains. */
  claimTimeout(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status === "active") {
        throw new ChessError(409, "chess_timeout_not_reached", "The opponent still has time", {
          match: await matchToWire(tx, ctx, match, uid),
        });
      }
      const byTime =
        match.reason === "timeout" ||
        match.reason === "timeout_vs_insufficient" ||
        match.reason === "first_move_timeout";
      return byTime ? matchToWire(tx, ctx, match, uid) : this.notActive(tx, ctx, match, uid);
    });
  }

  // ---- draw offers -------------------------------------------------------

  offerDraw(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match, color } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status !== "active") return this.notActive(tx, ctx, match, uid);
      if (plyOf(match) < 2) {
        throw new ChessError(
          409,
          "chess_draw_not_allowed",
          "Abort the game instead of offering a draw",
        );
      }
      if (match.drawOfferBy === uid) return matchToWire(tx, ctx, match, uid);
      if (match.drawOfferBy) {
        // Both sides want a draw: treat the crossing offer as an acceptance.
        await endMatch(tx, ctx, match, {
          status: "finished",
          result: "1/2-1/2",
          reason: "draw_agreement",
        });
        return matchToWire(tx, ctx, match, uid);
      }
      if ((await tx.countEvents(id, "draw_offered", uid)) >= MAX_DRAW_OFFERS) {
        throw new ChessError(409, "chess_draw_not_allowed", "Too many draw offers");
      }
      match.drawOfferBy = uid;
      await emit(tx, ctx, match, { type: "draw_offered", actorUid: uid, payload: { by: color } });
      await persist(tx, ctx, match);
      return matchToWire(tx, ctx, match, uid);
    });
  }

  respondDraw(uid: string, id: string, accept: boolean): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match, color } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status !== "active") return this.notActive(tx, ctx, match, uid);
      if (!match.drawOfferBy || match.drawOfferBy === uid) {
        throw new ChessError(409, "chess_no_draw_offer", "There is no draw offer to answer");
      }
      if (accept) {
        await endMatch(tx, ctx, match, {
          status: "finished",
          result: "1/2-1/2",
          reason: "draw_agreement",
        });
      } else {
        match.drawOfferBy = null;
        await emit(tx, ctx, match, {
          type: "draw_declined",
          actorUid: uid,
          payload: { by: color },
        });
        await persist(tx, ctx, match);
      }
      return matchToWire(tx, ctx, match, uid);
    });
  }

  // ---- rematch -----------------------------------------------------------

  /** Offers a rematch; when the opponent already offered, it starts the new match instead. */
  offerRematch(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match, color } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status === "active" || match.rematchMatchId) {
        throw new ChessError(409, "chess_rematch_not_available", "No rematch is possible now");
      }
      if (match.rematchOfferBy === uid) return matchToWire(tx, ctx, match, uid);
      // A bot always accepts (the persona stays, colours swap).
      if (match.rematchOfferBy || hasBot(match)) return this.startRematch(tx, ctx, match, uid);
      match.rematchOfferBy = uid;
      await emit(tx, ctx, match, {
        type: "rematch_offered",
        actorUid: uid,
        payload: { by: color },
      });
      await persist(tx, ctx, match);
      return matchToWire(tx, ctx, match, uid);
    });
  }

  /** Accepts the opponent's offer and resolves with the NEW match (colours swapped). */
  acceptRematch(uid: string, id: string): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      const { match } = await this.loadForAction(tx, ctx, id, uid);
      if (match.status === "active" || match.rematchMatchId || !match.rematchOfferBy) {
        throw new ChessError(409, "chess_rematch_not_available", "There is no rematch offer");
      }
      if (match.rematchOfferBy === uid) {
        throw new ChessError(
          409,
          "chess_rematch_not_available",
          "Wait for your opponent to accept",
        );
      }
      return this.startRematch(tx, ctx, match, uid);
    });
  }

  private async startRematch(
    tx: ChessTx,
    ctx: OpCtx,
    old: ChessMatchRecord,
    uid: string,
  ): Promise<ChessMatchWire> {
    const id = this.lobby.newId();
    const botColor = old.botColor ? otherColor(old.botColor) : null;
    const humanUid = old.botColor === "white" ? old.blackUid : old.whiteUid;
    // The bot keeps its uid (and persona) across rematches, as a person's uid never changes.
    const botUid = old.botColor === "white" ? old.whiteUid : old.botColor ? old.blackUid : null;
    const next = await startMatch(tx, ctx, {
      id,
      whiteUid: botUid && botColor === "white" ? botUid : botColor ? humanUid : old.blackUid,
      blackUid: botUid && botColor === "black" ? botUid : botColor ? humanUid : old.whiteUid,
      baseSeconds: old.baseSeconds,
      incrementSeconds: old.incrementSeconds,
      rated: old.rated,
      origin: "rematch",
      ...(botColor && old.botPersona ? { bot: { color: botColor, persona: old.botPersona } } : {}),
    });
    old.rematchMatchId = next.id;
    await emit(tx, ctx, old, {
      type: "rematch_accepted",
      actorUid: uid,
      payload: { matchId: next.id },
    });
    await persist(tx, ctx, old);
    return matchToWire(tx, ctx, next, uid);
  }

  // ---- chat --------------------------------------------------------------

  sendChat(uid: string, id: string, phrase: ChessChatPhrase): Promise<ChessMatchWire> {
    return this.run(async (tx, ctx) => {
      if (!(CHAT_PHRASES as readonly string[]).includes(phrase)) {
        throw new ChessError(400, "chess_invalid_request", "Unknown phrase");
      }
      const { match, color } = await this.loadForAction(tx, ctx, id, uid);
      if ((await tx.countEvents(id, "chat", uid)) >= MAX_CHAT_PER_PLAYER) {
        throw new ChessError(429, "chess_chat_limit", "Chat limit reached for this match");
      }
      await emit(tx, ctx, match, { type: "chat", actorUid: uid, payload: { by: color, phrase } });
      await persist(tx, ctx, match);
      return matchToWire(tx, ctx, match, uid);
    });
  }

  // ---- cron and advance ----------------------------------------------------

  private get sweepDeps() {
    return { lobby: this.lobby, botFillPolicy: this.botFillPolicy, choose: this.choose };
  }

  /** Backstop for matches nobody reads: timeouts, ticket pairing/bot fill/expiry, room expiry. */
  sweep(limit = 100): Promise<SweepResult> {
    return this.run((tx, ctx) => sweepAll(tx, ctx, this.sweepDeps, limit));
  }

  /**
   * The match service's advance for one due deadline (relay timer, deadline cron): applies
   * whatever is due (timeout, inactivity, the bot's reply, ticket pairing, bot fill, expiry) and
   * reports the next deadline. Idempotent: an early or repeated call changes nothing.
   */
  advance(key: DeadlineKey): Promise<AdvanceOutcome> {
    return this.run((tx, ctx) => advanceSubject(tx, ctx, this.sweepDeps, key));
  }

  /** The opaque seat of `uid` in `matchId` for a relay token, or `null` when they hold none. */
  seatOf(uid: string, matchId: string): Promise<{ sub: string; seat: 0 | 1 } | null> {
    return this.run(async (tx) => {
      const match = await tx.getMatch(matchId);
      const color = match ? colorOf(match, uid) : null;
      if (!color) return null;
      return { sub: seatPublicId(matchId, color), seat: color === "white" ? 0 : 1 };
    });
  }

  /**
   * Server-side only (never on the wire): the match's bot seat and when its reply is due, or
   * `null` for a match with no bot. The realtime hub uses it to show the bot seat as present and
   * to apply the reply on time without the relay.
   */
  botSeatOf(matchId: string): Promise<{ color: ChessColor; dueAtMs: number | null } | null> {
    return this.run(async (tx) => {
      const match = await tx.getMatch(matchId);
      if (!match?.botColor) return null;
      return { color: match.botColor, dueAtMs: botMoveDueMs(match) };
    });
  }
}
