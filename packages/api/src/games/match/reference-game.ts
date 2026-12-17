import {
  type AdvanceResult,
  type BotFillPolicy,
  botFillDecision,
  createRng,
  DEFAULT_RATING_WINDOW,
  type DeadlineKey,
  type DeadlineRef,
  firstTurnDeadline,
  groupTickets,
  LUDO_BOT_FILL_POLICY,
  LUDO_MISSED_TURN_POLICY,
  LUDO_THINK_PROFILE,
  LUDO_TURN_CLOCK,
  type MatchEndReason,
  type MatchScheduler,
  type MatchTelemetry,
  type MatchTicket,
  type MatchTransport,
  type MissedTurnPolicy,
  NO_RATING_WINDOW,
  onMissedTurn,
  persona,
  personaSeed,
  pickPairs,
  queueKey,
  type RatingWindowPolicy,
  type TurnClockPolicy,
  thinkTimeMs,
  turnDeadline,
} from "@repo/match-core";
import type { MatchGameAdapter, RelayAccess } from "./advance-registry";
import type {
  GenericMatchStore,
  GenericSeat,
  GenericSession,
  GenericTicket,
} from "./generic-types";
import {
  applyStep,
  chooseBotStep,
  isLegalStep,
  REFERENCE_GAME_ID,
  type ReferenceState,
  TARGET_TOTAL,
} from "./reference-game-rules";

/// The reference game adapter: proves ticket -> match -> bot fill -> turns -> timeout -> end runs
/// through the generic tables, the core policies and the scheduler/telemetry/transport ports.
/// Production games (Ludo, Chess) keep their own tables; this one exists for tests and as the
/// template new games copy.

export class ReferenceGameError extends Error {
  constructor(
    readonly code:
      | "invalid_step"
      | "match_not_found"
      | "match_not_active"
      | "not_a_participant"
      | "not_your_turn"
      | "invalid_command_id"
      | "invalid_state"
      | "version_conflict",
  ) {
    super(code);
    this.name = "ReferenceGameError";
  }
}

export interface ReferenceGameConfig {
  clock: TurnClockPolicy;
  missedTurns: MissedTurnPolicy;
  botFill: BotFillPolicy;
  /** Rated queues use the rating window; free queues pair anyone. */
  ratedWindow: RatingWindowPolicy;
  /** How long a ticket waits before it expires. */
  ticketTtlMs: number;
  avatarIds: readonly string[];
}

const DEFAULT_REFERENCE_CONFIG: ReferenceGameConfig = {
  clock: LUDO_TURN_CLOCK,
  missedTurns: LUDO_MISSED_TURN_POLICY,
  botFill: LUDO_BOT_FILL_POLICY,
  ratedWindow: DEFAULT_RATING_WINDOW,
  ticketTtlMs: 120_000,
  avatarIds: ["fox", "owl", "lynx", "heron", "otter"],
};

export interface ReferenceGameDependencies<Tx> {
  store: GenericMatchStore<Tx>;
  scheduler: MatchScheduler<Tx>;
  telemetry: MatchTelemetry<Tx>;
  transport: MatchTransport;
  /** Defaults to `reference`; tests on a shared database pass a unique id per test. */
  gameId?: string;
  nowMs?: () => number;
  newId?: () => string;
  config?: Partial<ReferenceGameConfig>;
}

export interface TicketInput {
  rating?: number;
  /** The queue permits server bots (free, unrated, unstaked play only). */
  allowBots?: boolean;
  rated?: boolean;
  staked?: boolean;
}

/** What a client sees of a match. Never carries uids, `isBot` or any bot marker. */
export interface ReferenceMatchView {
  matchId: string;
  status: GenericSession["status"];
  version: number;
  total: number;
  target: number;
  yourSeat: number;
  turnSeat: number | null;
  turnDueAt: string | null;
  winnerSeat: number | null;
  endReason: MatchEndReason | null;
  seats: Array<{
    seat: number;
    seatId: string;
    name: string | null;
    avatarId: string | null;
    rating: number | null;
  }>;
}

export interface TicketView {
  ticketId: string;
  status: GenericTicket["status"];
  matchId: string | null;
}

const ticketRef = (ticket: GenericTicket, dueAtMs: number, version: number): DeadlineRef => ({
  gameId: ticket.gameId,
  kind: "ticket",
  id: ticket.id,
  dueAt: new Date(dueAtMs).toISOString(),
  version,
});

export class ReferenceGame<Tx> implements MatchGameAdapter {
  readonly gameId: string;
  private readonly nowMs: () => number;
  private readonly newId: () => string;
  private readonly config: ReferenceGameConfig;

  constructor(private readonly deps: ReferenceGameDependencies<Tx>) {
    this.gameId = deps.gameId ?? REFERENCE_GAME_ID;
    this.nowMs = deps.nowMs ?? Date.now;
    this.newId = deps.newId ?? (() => crypto.randomUUID());
    this.config = { ...DEFAULT_REFERENCE_CONFIG, ...deps.config };
  }

  // ---- tickets and matchmaking -------------------------------------------------------------

  /** Queues the player (idempotent: a second call returns the live ticket) and pairs if possible. */
  async createTicket(subject: string, input: TicketInput = {}): Promise<TicketView> {
    const now = this.nowMs();
    const staked = input.staked ?? false;
    const rated = input.rated ?? false;
    const outcome = await this.deps.store.transact(async (tx) => {
      const existing = await this.deps.store.findSearchingTicket(tx, this.gameId, subject);
      if (existing) return { ticketId: existing.id, created: false, matchIds: [] as string[] };
      const ticket: GenericTicket = {
        id: this.newId(),
        gameId: this.gameId,
        subject,
        queueKey: queueKey(this.gameId, { rated, staked }),
        rating: input.rating ?? 1000,
        // Bots never play coin-stake or rated matches, whatever the caller asked for.
        allowBots: (input.allowBots ?? false) && !staked && !rated,
        rated,
        staked,
        status: "searching",
        matchId: null,
        createdAt: new Date(now),
        expiresAt: new Date(now + this.config.ticketTtlMs),
      };
      if (!(await this.deps.store.insertTicket(tx, ticket))) {
        // Lost a race with another create for the same player: the winner's ticket is the live one.
        const winner = await this.deps.store.findSearchingTicket(tx, this.gameId, subject);
        if (!winner) throw new ReferenceGameError("invalid_state");
        return { ticketId: winner.id, created: false, matchIds: [] as string[] };
      }
      await this.deps.telemetry.record(tx, {
        event: "ticket_created",
        gameId: this.gameId,
        ticketId: ticket.id,
        subjectKind: "human",
      });
      await this.deps.scheduler.upsert(tx, ticketRef(ticket, this.nextTicketDueMs(ticket), 1));
      const matchIds = await this.pairSearching(tx, now);
      return { ticketId: ticket.id, created: true, matchIds };
    });
    await this.publishStarted(outcome.matchIds);
    return this.ticketView(outcome.ticketId);
  }

  async cancelTicket(subject: string): Promise<TicketView | null> {
    return this.deps.store.transact(async (tx) => {
      const ticket = await this.deps.store.findSearchingTicket(tx, this.gameId, subject);
      if (!ticket) return null;
      const locked = await this.deps.store.getTicket(tx, ticket.id, true);
      if (locked?.status !== "searching") return null;
      await this.deps.store.setTicketStatus(tx, ticket.id, "cancelled");
      await this.deps.scheduler.clear(tx, this.ticketKey(ticket.id));
      await this.deps.telemetry.record(tx, {
        event: "ticket_cancelled",
        gameId: this.gameId,
        ticketId: ticket.id,
        subjectKind: "human",
        valueMs: this.nowMs() - ticket.createdAt.getTime(),
      });
      return { ticketId: ticket.id, status: "cancelled" as const, matchId: null };
    });
  }

  async ticketView(ticketId: string): Promise<TicketView> {
    return this.deps.store.transact(async (tx) => {
      const ticket = await this.deps.store.getTicket(tx, ticketId, false);
      if (!ticket) throw new ReferenceGameError("match_not_found");
      return { ticketId: ticket.id, status: ticket.status, matchId: ticket.matchId };
    });
  }

  private ticketKey(id: string): DeadlineKey {
    return { gameId: this.gameId, kind: "ticket", id };
  }

  private coreTicket(ticket: GenericTicket): MatchTicket {
    return {
      id: ticket.id,
      gameId: ticket.gameId,
      queue: ticket.queueKey,
      subject: ticket.subject,
      rating: ticket.rating,
      createdAtMs: ticket.createdAt.getTime(),
      staked: ticket.staked,
      rated: ticket.rated,
      allowBots: ticket.allowBots,
    };
  }

  /** The earlier of the ticket's bot-fill moment (when bots may fill) and its expiry. */
  private nextTicketDueMs(ticket: GenericTicket): number {
    const decision = botFillDecision(this.coreTicket(ticket), this.config.botFill, 0);
    const expiry = ticket.expiresAt.getTime();
    return "readyAtMs" in decision ? Math.min(decision.readyAtMs, expiry) : expiry;
  }

  /** Pairs every compatible set of searching tickets. Returns the ids of the matches it created. */
  private async pairSearching(tx: Tx, now: number): Promise<string[]> {
    await this.deps.store.lockMatchmaking(tx, this.gameId);
    const searching = await this.deps.store.lockSearchingTickets(tx, this.gameId, 200);
    const byId = new Map(searching.map((ticket) => [ticket.id, ticket]));
    const created: string[] = [];
    for (const [, queue] of groupTickets(searching.map((ticket) => this.coreTicket(ticket)))) {
      const sample = queue[0];
      if (!sample) continue;
      const window = sample.rated ? this.config.ratedWindow : NO_RATING_WINDOW;
      for (const [a, b] of pickPairs(queue, window, now).pairs) {
        const first = byId.get(a.id);
        const second = byId.get(b.id);
        if (!first || !second) continue;
        created.push(await this.createMatch(tx, [first, second], now));
      }
    }
    return created;
  }

  // ---- match lifecycle ---------------------------------------------------------------------

  /** Creates a match from one or two humans' tickets; a single ticket gets a bot opponent. */
  private async createMatch(tx: Tx, tickets: GenericTicket[], now: number): Promise<string> {
    const matchId = this.newId();
    const humans = tickets.map((ticket, index) => ({ ticket, index }));
    const botFilled = tickets.length === 1;
    const anchor = tickets[0];
    if (!anchor) throw new RangeError("createMatch: no tickets");
    if (botFilled && (anchor.staked || anchor.rated || !anchor.allowBots)) {
      throw new Error("createMatch: refusing to seat a bot in a staked, rated or no-bot match");
    }
    const order = createRng(`seat-order:${matchId}`)() < 0.5 ? [0, 1] : [1, 0];
    const seatCount = 2;
    const seats: GenericSeat[] = [];
    for (let seat = 0; seat < seatCount; seat++) {
      const humanIndex = order[seat] ?? seat;
      const human = humans.find((entry) => entry.index === humanIndex);
      if (human) {
        seats.push({
          seat,
          subject: human.ticket.subject,
          isBot: false,
          persona: null,
          publicId: this.newId(),
          missedTurns: 0,
          botTakeover: false,
        });
      } else {
        seats.push({
          seat,
          subject: null,
          isBot: true,
          // Generated once and stored; never recomputed from the seed on read.
          persona: persona(personaSeed(matchId, seat), {
            avatarIds: this.config.avatarIds,
            humanRating: anchor.rating,
          }),
          publicId: this.newId(),
          missedTurns: 0,
          botTakeover: false,
        });
      }
    }
    const session: GenericSession<ReferenceState> = {
      gameId: this.gameId,
      matchId,
      queueKey: anchor.queueKey,
      status: "active",
      rated: anchor.rated,
      staked: anchor.staked,
      // Every human must have opted in; the match is never rated or staked when a bot is seated.
      allowBots: tickets.every((ticket) => ticket.allowBots),
      turnSeat: 0,
      version: 1,
      state: { total: 0, target: TARGET_TOTAL, moves: 0, turnDueAt: new Date(now).toISOString() },
      winnerSeat: null,
      endReason: null,
      seats,
      createdAt: new Date(now),
      updatedAt: new Date(now),
      endedAt: null,
    };
    this.armTurn(session, now, true);
    await this.deps.store.insertSession(tx, session);
    await this.deps.store.appendEvent(
      tx,
      this.gameId,
      matchId,
      { type: "match_started", seat: null, payload: { seats: seatCount } },
      new Date(now),
    );
    await this.deps.scheduler.upsert(tx, this.matchRef(session));
    for (const ticket of tickets) {
      await this.deps.store.setTicketStatus(tx, ticket.id, "matched", matchId);
      await this.deps.scheduler.clear(tx, this.ticketKey(ticket.id));
      await this.deps.telemetry.record(tx, {
        event: "matched",
        gameId: this.gameId,
        matchId,
        ticketId: ticket.id,
        subjectKind: "human",
        valueMs: now - ticket.createdAt.getTime(),
      });
    }
    if (botFilled) {
      await this.deps.telemetry.record(tx, {
        event: "bot_filled",
        gameId: this.gameId,
        matchId,
        ticketId: anchor.id,
        subjectKind: "bot",
        valueMs: now - anchor.createdAt.getTime(),
      });
    }
    await this.deps.telemetry.record(tx, {
      event: "match_started",
      gameId: this.gameId,
      matchId,
      subjectKind: "human",
    });
    return matchId;
  }

  private matchRef(session: GenericSession<ReferenceState>): DeadlineRef {
    return {
      gameId: this.gameId,
      kind: "match",
      id: session.matchId,
      dueAt: session.state.turnDueAt,
      version: session.version,
    };
  }

  private isBotTurn(session: GenericSession): boolean {
    const seat = session.seats.find((entry) => entry.seat === session.turnSeat);
    return Boolean(seat && (seat.isBot || seat.botTakeover));
  }

  /** Sets when the seat to move times out, or when the bot answers. Mutates `session.state`. */
  private armTurn(session: GenericSession<ReferenceState>, now: number, first = false): void {
    let dueMs: number;
    if (this.isBotTurn(session)) {
      const seed = `${session.matchId}:${session.turnSeat}:${session.state.moves}`;
      dueMs = now + thinkTimeMs(seed, LUDO_THINK_PROFILE);
    } else {
      dueMs = first
        ? firstTurnDeadline(this.config.clock, now)
        : turnDeadline(this.config.clock, now);
    }
    session.state = { ...session.state, turnDueAt: new Date(dueMs).toISOString() };
  }

  /** Persists a change: bumps the version, guards against a concurrent writer, rearms the deadline. */
  private async commit(
    tx: Tx,
    session: GenericSession<ReferenceState>,
    now: number,
  ): Promise<void> {
    const expected = session.version;
    session.version = expected + 1;
    session.updatedAt = new Date(now);
    if (!(await this.deps.store.saveSession(tx, session, expected))) {
      throw new ReferenceGameError("version_conflict");
    }
    if (session.status === "active") {
      await this.deps.scheduler.upsert(tx, this.matchRef(session));
    } else {
      await this.deps.scheduler.clear(tx, {
        gameId: this.gameId,
        kind: "match",
        id: session.matchId,
      });
    }
  }

  private async finish(
    tx: Tx,
    session: GenericSession<ReferenceState>,
    winnerSeat: number,
    reason: MatchEndReason,
    now: number,
  ): Promise<void> {
    session.status = "finished";
    session.turnSeat = null;
    session.winnerSeat = winnerSeat;
    session.endReason = reason;
    session.endedAt = new Date(now);
    await this.commit(tx, session, now);
    await this.deps.store.appendEvent(
      tx,
      this.gameId,
      session.matchId,
      { type: "match_ended", seat: null, payload: { winnerSeat, reason } },
      new Date(now),
    );
    await this.deps.telemetry.record(tx, {
      event: "match_ended",
      gameId: this.gameId,
      matchId: session.matchId,
      subjectKind: "human",
      reason,
    });
  }

  /** Plays `amount` for the seat to move and either ends the match or passes the turn. */
  private async playStep(
    tx: Tx,
    session: GenericSession<ReferenceState>,
    seat: number,
    amount: number,
    now: number,
  ): Promise<void> {
    const { total, won } = applyStep(session.state, amount);
    session.state = { ...session.state, total, moves: session.state.moves + 1 };
    await this.deps.store.appendEvent(
      tx,
      this.gameId,
      session.matchId,
      { type: "step", seat, payload: { amount, total } },
      new Date(now),
    );
    if (won) {
      await this.finish(tx, session, seat, "completed", now);
      return;
    }
    session.turnSeat = seat === 0 ? 1 : 0;
    this.armTurn(session, now);
    await this.commit(tx, session, now);
  }

  // ---- player commands ---------------------------------------------------------------------

  async play(
    subject: string,
    matchId: string,
    input: { commandId: string; amount: unknown },
  ): Promise<ReferenceMatchView> {
    if (
      typeof input.commandId !== "string" ||
      input.commandId.length < 8 ||
      input.commandId.length > 64
    ) {
      throw new ReferenceGameError("invalid_command_id");
    }
    if (!isLegalStep(input.amount)) throw new ReferenceGameError("invalid_step");
    const amount = input.amount;
    const now = this.nowMs();
    const view = await this.deps.store.transact(async (tx) => {
      const session = await this.deps.store.getSession(tx, this.gameId, matchId, true);
      if (!session) throw new ReferenceGameError("match_not_found");
      const seat = session.seats.find((entry) => entry.subject === subject);
      if (!seat) throw new ReferenceGameError("not_a_participant");
      const replay = await this.deps.store.getCommandResponse(
        tx,
        this.gameId,
        matchId,
        subject,
        input.commandId,
      );
      if (replay) return replay.response as ReferenceMatchView;
      if (session.status !== "active") throw new ReferenceGameError("match_not_active");
      if (session.turnSeat !== seat.seat) throw new ReferenceGameError("not_your_turn");
      const typed = session as GenericSession<ReferenceState>;
      // The human is back: any bot standing in for them hands the seat back.
      seat.missedTurns = 0;
      seat.botTakeover = false;
      await this.playStep(tx, typed, seat.seat, amount, now);
      const result = this.toView(typed, seat.seat);
      await this.deps.store.putCommandResponse(
        tx,
        this.gameId,
        matchId,
        subject,
        input.commandId,
        result,
      );
      return result;
    });
    await this.publish(matchId, view.version);
    return view;
  }

  async getMatch(subject: string, matchId: string): Promise<ReferenceMatchView> {
    return this.deps.store.transact(async (tx) => {
      const session = await this.deps.store.getSession(tx, this.gameId, matchId, false);
      const seat = session?.seats.find((entry) => entry.subject === subject);
      if (!session || !seat) throw new ReferenceGameError("match_not_found");
      return this.toView(session as GenericSession<ReferenceState>, seat.seat);
    });
  }

  async authorizeRelay(subject: string, matchId: string): Promise<RelayAccess | null> {
    return this.deps.store.transact(async (tx) => {
      const session = await this.deps.store.getSession(tx, this.gameId, matchId, false);
      const seat = session?.seats.find((entry) => entry.subject === subject);
      return seat ? { sub: seat.publicId, seat: seat.seat } : null;
    });
  }

  private toView(session: GenericSession<ReferenceState>, yourSeat: number): ReferenceMatchView {
    return {
      matchId: session.matchId,
      status: session.status,
      version: session.version,
      total: session.state.total,
      target: session.state.target,
      yourSeat,
      turnSeat: session.turnSeat,
      turnDueAt: session.status === "active" ? session.state.turnDueAt : null,
      winnerSeat: session.winnerSeat,
      endReason: session.endReason,
      seats: session.seats.map((seat) => ({
        seat: seat.seat,
        seatId: seat.publicId,
        name: seat.persona?.name ?? null,
        avatarId: seat.persona?.avatarId ?? null,
        rating: seat.persona?.rating ?? null,
      })),
    };
  }

  // ---- advance: relay timer, cron sweep and lazy updates -----------------------------------

  async advance(ref: DeadlineKey & { version?: number }, nowIso: string): Promise<AdvanceResult> {
    const now = Date.parse(nowIso);
    if (ref.kind === "ticket") return this.advanceTicket(ref.id, now, ref.version ?? 0);
    if (ref.kind === "match") return this.advanceMatch(ref.id, now);
    return { next: null };
  }

  private async advanceTicket(id: string, now: number, version: number): Promise<AdvanceResult> {
    let startedMatch: string | null = null;
    let pairedMatches: string[] = [];
    const result = await this.deps.store.transact(async (tx): Promise<AdvanceResult> => {
      const ticket = await this.deps.store.getTicket(tx, id, true);
      if (ticket?.status !== "searching") {
        await this.deps.scheduler.clear(tx, this.ticketKey(id));
        return { next: null };
      }
      if (now >= ticket.expiresAt.getTime()) {
        await this.deps.store.setTicketStatus(tx, id, "expired");
        await this.deps.scheduler.clear(tx, this.ticketKey(id));
        await this.deps.telemetry.record(tx, {
          event: "ticket_expired",
          gameId: this.gameId,
          ticketId: id,
          subjectKind: "human",
          valueMs: now - ticket.createdAt.getTime(),
        });
        return { next: null };
      }
      // Any wake-up is a chance to pair (rating windows widen with waiting time).
      pairedMatches = await this.pairSearching(tx, now);
      const current = await this.deps.store.getTicket(tx, id, false);
      if (current?.status !== "searching") return { next: null };
      const decision = botFillDecision(this.coreTicket(ticket), this.config.botFill, now);
      if (decision.fill) {
        startedMatch = await this.createMatch(tx, [ticket], now);
        return { next: null };
      }
      // Not time yet (an early or repeated call): keep the ticket's own deadline.
      const next = ticketRef(ticket, this.nextTicketDueMs(ticket), Math.max(version, 0) + 1);
      await this.deps.scheduler.upsert(tx, next);
      return { next };
    });
    await this.publishStarted([...pairedMatches, ...(startedMatch ? [startedMatch] : [])]);
    return result;
  }

  private async advanceMatch(matchId: string, now: number): Promise<AdvanceResult> {
    const outcome = await this.deps.store.transact(async (tx) => {
      const found = await this.deps.store.getSession(tx, this.gameId, matchId, true);
      const key: DeadlineKey = { gameId: this.gameId, kind: "match", id: matchId };
      if (found?.status !== "active") {
        await this.deps.scheduler.clear(tx, key);
        return { result: { next: null } as AdvanceResult, changed: false, version: 0 };
      }
      const session = found as GenericSession<ReferenceState>;
      if (now < Date.parse(session.state.turnDueAt)) {
        // Early or repeated call: nothing is due, the stored deadline stands.
        return {
          result: { next: this.matchRef(session) } as AdvanceResult,
          changed: false,
          version: 0,
        };
      }
      const seatNumber = session.turnSeat;
      const seat = session.seats.find((entry) => entry.seat === seatNumber);
      if (seatNumber === null || !seat) throw new ReferenceGameError("invalid_state");
      const dueAt = Date.parse(session.state.turnDueAt);

      if (seat.isBot || seat.botTakeover) {
        const seed = `${matchId}:${seatNumber}:${session.state.moves}`;
        await this.playStep(tx, session, seatNumber, chooseBotStep(session.state, seed), now);
      } else {
        await this.handleMissedTurn(tx, session, seat, now, dueAt);
      }
      const result: AdvanceResult = {
        next: session.status === "active" ? this.matchRef(session) : null,
        subjectKind: seat.isBot || seat.botTakeover ? "bot" : "human",
      };
      return { result, changed: true, version: session.version };
    });
    if (outcome.changed) await this.publish(matchId, outcome.version);
    return outcome.result;
  }

  private async handleMissedTurn(
    tx: Tx,
    session: GenericSession<ReferenceState>,
    seat: GenericSeat,
    now: number,
    dueAt: number,
  ): Promise<void> {
    seat.missedTurns += 1;
    await this.deps.telemetry.record(tx, {
      event: "turn_timeout",
      gameId: this.gameId,
      matchId: session.matchId,
      subjectKind: "human",
      valueMs: Math.max(0, now - dueAt),
      meta: { misses: seat.missedTurns },
    });
    await this.deps.store.appendEvent(
      tx,
      this.gameId,
      session.matchId,
      { type: "turn_missed", seat: seat.seat, payload: { misses: seat.missedTurns } },
      new Date(now),
    );
    const action = onMissedTurn(this.config.missedTurns, seat.missedTurns, {
      botsAllowed: session.allowBots,
      staked: session.staked,
      rated: session.rated,
    });
    if (action === "forfeit") {
      await this.finish(tx, session, seat.seat === 0 ? 1 : 0, "forfeit", now);
      return;
    }
    if (action === "takeover") {
      seat.botTakeover = true;
      await this.deps.telemetry.record(tx, {
        event: "afk_takeover",
        gameId: this.gameId,
        matchId: session.matchId,
        subjectKind: "bot",
      });
      this.armTurn(session, now);
      await this.commit(tx, session, now);
      return;
    }
    // The miss costs the turn: it passes to the opponent.
    session.turnSeat = seat.seat === 0 ? 1 : 0;
    this.armTurn(session, now);
    await this.commit(tx, session, now);
  }

  // ---- publishing --------------------------------------------------------------------------

  private async publish(matchId: string, version: number): Promise<void> {
    await this.deps.transport.publish({
      gameId: this.gameId,
      matchId,
      payload: { type: "state", version },
    });
  }

  private async publishStarted(matchIds: readonly string[]): Promise<void> {
    for (const matchId of matchIds) await this.publish(matchId, 1);
  }
}
