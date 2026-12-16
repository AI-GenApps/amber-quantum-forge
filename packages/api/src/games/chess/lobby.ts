import type { BotFillPolicy } from "@repo/match-core";
import { botPersonaFor, botSeatUid } from "./bot-seat";
import {
  type ChessColor,
  type ChessLimits,
  type ChessMatchRecord,
  type ChessRoomRecord,
  type ChessTicketRecord,
  type ChessTimeControl,
  ROOM_TTL_MS,
  TICKET_TTL_MS,
} from "./contracts";
import { chessBotFillDue } from "./deadlines";
import { ChessError } from "./errors";
import { ensurePlayer, type OpCtx, queueTelemetry, startMatch } from "./match-ops";
import type { ChessTx } from "./store";
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "./validation";
import { ticketWindow } from "./view";

/// Rooms (private codes) and quick-match tickets: the two ways to create a match.

export interface LobbyEnv {
  /** Uniform number in [0, 1). */
  random: () => number;
  newId: () => string;
}

const pick = (random: () => number, size: number): number =>
  Math.min(size - 1, Math.floor(random() * size));

const newRoomCode = (random: () => number): string => {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET.charAt(pick(random, ROOM_CODE_ALPHABET.length));
  }
  return code;
};

/**
 * Thrown (rolling the transaction back) when a create lost the race for its idempotency key to a
 * concurrent request of the same player: the caller runs the create again and finds the winner.
 */
export class IdempotencyRaceError extends Error {
  constructor() {
    super("idempotency key already used by a concurrent request");
  }
}

/** What a create asks of its caller once it is known not to be a replay of an earlier create. */
export interface CreateGuard {
  /** Charges the create to the player's rate budget; throws 429 when it is spent. */
  admit(): void;
  /** Brings the player's running matches up to now (bot replies, timeouts) so the caps count live ones. */
  settleActive(tx: ChessTx, ctx: OpCtx, uid: string): Promise<void>;
}

export const createRoom = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  hostUid: string,
  input: ChessTimeControl & {
    rated: boolean;
    hostColor: ChessRoomRecord["hostColor"];
    idempotencyKey: string | null;
  },
  limits: ChessLimits,
  guard: CreateGuard,
): Promise<ChessRoomRecord> => {
  // A replay returns the first room before anything is charged or capped.
  if (input.idempotencyKey) {
    const existing = await tx.findRoomByIdempotencyKey(hostUid, input.idempotencyKey);
    if (existing) return existing;
  }
  guard.admit();
  // The player's row serialises their concurrent creates, so the cap below cannot be raced.
  await ensurePlayer(tx, ctx, hostUid);
  await tx.getPlayerForUpdate(hostUid);
  const open = (await tx.listOpenRoomsFor(hostUid)).filter(
    (room) => room.expiresAt.getTime() > ctx.now.getTime(),
  );
  if (open.length >= limits.openRooms) {
    throw new ChessError(
      409,
      "chess_room_limit",
      `You can have at most ${limits.openRooms} open rooms; cancel one first`,
    );
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newRoomCode(env.random);
    if (await tx.getRoom(code)) continue;
    const room: ChessRoomRecord = {
      code,
      hostUid,
      guestUid: null,
      baseSeconds: input.baseSeconds,
      incrementSeconds: input.incrementSeconds,
      rated: input.rated,
      hostColor: input.hostColor,
      status: "open",
      matchId: null,
      expiresAt: new Date(ctx.now.getTime() + ROOM_TTL_MS),
      idempotencyKey: input.idempotencyKey,
      createdAt: ctx.now,
    };
    if (!(await tx.insertRoom(room))) throw new IdempotencyRaceError();
    return room;
  }
  throw new ChessError(503, "chess_unavailable", "Could not allocate a room code");
};

/** Marks an open room expired once its TTL passed; returns the fresh row. */
export const expireRoomIfDue = async (
  tx: ChessTx,
  ctx: OpCtx,
  room: ChessRoomRecord,
): Promise<ChessRoomRecord> => {
  if (room.status === "open" && room.expiresAt.getTime() <= ctx.now.getTime()) {
    await tx.updateRoom(room.code, { status: "expired" });
    return { ...room, status: "expired" };
  }
  return room;
};

export const joinRoom = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  room: ChessRoomRecord,
  guestUid: string,
): Promise<{ room: ChessRoomRecord; match: ChessMatchRecord }> => {
  if (room.hostUid === guestUid) {
    throw new ChessError(409, "chess_own_room", "You cannot join your own room");
  }
  const hostWhite =
    room.hostColor === "white" ? true : room.hostColor === "black" ? false : env.random() < 0.5;
  const match = await startMatch(tx, ctx, {
    id: env.newId(),
    whiteUid: hostWhite ? room.hostUid : guestUid,
    blackUid: hostWhite ? guestUid : room.hostUid,
    baseSeconds: room.baseSeconds,
    incrementSeconds: room.incrementSeconds,
    rated: room.rated,
    origin: "room",
  });
  const joined: ChessRoomRecord = { ...room, status: "matched", guestUid, matchId: match.id };
  await tx.updateRoom(room.code, { status: "matched", guestUid, matchId: match.id });
  return { room: joined, match };
};

/** Ends a waiting ticket as cancelled (by the player, or replaced by a newer search). */
export const cancelWaitingTicket = async (
  tx: ChessTx,
  ctx: OpCtx,
  ticket: ChessTicketRecord,
): Promise<ChessTicketRecord> => {
  await tx.updateTicket(ticket.id, { status: "cancelled" }, ctx.now);
  queueTelemetry(ctx, {
    event: "ticket_cancelled",
    ticketId: ticket.id,
    valueMs: waitedMs(ctx, ticket),
    meta: ticketMeta(ticket),
  });
  return { ...ticket, status: "cancelled" };
};

const waitedMs = (ctx: OpCtx, ticket: ChessTicketRecord): number =>
  Math.max(0, ctx.now.getTime() - ticket.createdAt.getTime());

const ticketMeta = (ticket: ChessTicketRecord) => ({
  rated: ticket.rated,
  baseSeconds: ticket.baseSeconds,
  incrementSeconds: ticket.incrementSeconds,
});

export const createTicket = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  uid: string,
  input: ChessTimeControl & { rated: boolean; idempotencyKey: string | null },
  limits: ChessLimits,
  guard: CreateGuard,
): Promise<ChessTicketRecord> => {
  // A replay returns the first ticket before anything is charged or capped.
  if (input.idempotencyKey) {
    const existing = await tx.findTicketByIdempotencyKey(uid, input.idempotencyKey);
    if (existing) return existing;
  }
  guard.admit();
  // Matches first (their locks come before a player's, as when a match ends), then the player's
  // row, which serialises their concurrent creates so the cap below cannot be raced.
  await guard.settleActive(tx, ctx, uid);
  const ensured = await ensurePlayer(tx, ctx, uid);
  const player = (await tx.getPlayerForUpdate(uid)) ?? ensured;
  const running = (await tx.listActiveMatchesFor(uid, 20)).filter(
    (match) => match.origin === "quickmatch",
  );
  if (running.length >= limits.activeQuickMatches) {
    throw new ChessError(
      409,
      "chess_active_match_limit",
      "Finish your running quick match before starting another",
      { matchId: running[0]?.id ?? null },
    );
  }
  for (const stale of await tx.listWaitingTicketsFor(uid)) {
    await cancelWaitingTicket(tx, ctx, stale);
  }
  const ticket: ChessTicketRecord = {
    id: env.newId(),
    uid,
    baseSeconds: input.baseSeconds,
    incrementSeconds: input.incrementSeconds,
    rated: input.rated,
    rating: player.rating,
    status: "waiting",
    matchId: null,
    idempotencyKey: input.idempotencyKey,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  if (!(await tx.insertTicket(ticket))) throw new IdempotencyRaceError();
  queueTelemetry(ctx, { event: "ticket_created", ticketId: ticket.id, meta: ticketMeta(ticket) });
  return ticket;
};

/** Cancels or expires a waiting ticket that outlived its TTL. */
export const expireTicketIfDue = async (
  tx: ChessTx,
  ctx: OpCtx,
  ticket: ChessTicketRecord,
): Promise<ChessTicketRecord> => {
  if (
    ticket.status === "waiting" &&
    ctx.now.getTime() - ticket.createdAt.getTime() >= TICKET_TTL_MS
  ) {
    await tx.updateTicket(ticket.id, { status: "expired" }, ctx.now);
    queueTelemetry(ctx, {
      event: "ticket_expired",
      ticketId: ticket.id,
      valueMs: waitedMs(ctx, ticket),
      meta: ticketMeta(ticket),
    });
    return { ...ticket, status: "expired" };
  }
  return ticket;
};

const markMatched = async (
  tx: ChessTx,
  ctx: OpCtx,
  ticket: ChessTicketRecord,
  matchId: string,
): Promise<void> => {
  await tx.updateTicket(ticket.id, { status: "matched", matchId }, ctx.now);
  queueTelemetry(ctx, {
    event: "matched",
    ticketId: ticket.id,
    matchId,
    valueMs: waitedMs(ctx, ticket),
    meta: ticketMeta(ticket),
  });
};

/**
 * Pairs a waiting ticket with the oldest compatible one: same time control
 * and rated flag, ratings within the larger of the two widening windows.
 * Returns the (possibly matched) ticket.
 */
const tryPair = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  ticket: ChessTicketRecord,
): Promise<ChessTicketRecord> => {
  if (ticket.status !== "waiting") return ticket;
  const nowMs = ctx.now.getTime();
  const candidates = await tx.listWaitingTickets(ticket, ticket.uid, 50);
  for (const candidate of candidates) {
    if (nowMs - candidate.createdAt.getTime() >= TICKET_TTL_MS) continue;
    const window = Math.max(ticketWindow(ticket, nowMs), ticketWindow(candidate, nowMs));
    if (Math.abs(candidate.rating - ticket.rating) > window) continue;
    const ticketWhite = env.random() < 0.5;
    const match = await startMatch(tx, ctx, {
      id: env.newId(),
      whiteUid: ticketWhite ? ticket.uid : candidate.uid,
      blackUid: ticketWhite ? candidate.uid : ticket.uid,
      baseSeconds: ticket.baseSeconds,
      incrementSeconds: ticket.incrementSeconds,
      rated: ticket.rated,
      origin: "quickmatch",
    });
    await markMatched(tx, ctx, candidate, match.id);
    await markMatched(tx, ctx, ticket, match.id);
    return { ...ticket, status: "matched", matchId: match.id };
  }
  return ticket;
};

/**
 * Seats a server bot against a waiting unrated ticket whose jittered wait is over. The bot gets
 * a persona rated near the player, a random colour and an opaque seat uid; the match is unrated.
 */
const fillWithBot = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  ticket: ChessTicketRecord,
): Promise<ChessTicketRecord> => {
  const human = await ensurePlayer(tx, ctx, ticket.uid);
  const matchId = env.newId();
  const botColor: ChessColor = env.random() < 0.5 ? "white" : "black";
  const botUid = botSeatUid(matchId, botColor);
  const match = await startMatch(tx, ctx, {
    id: matchId,
    whiteUid: botColor === "white" ? botUid : ticket.uid,
    blackUid: botColor === "white" ? ticket.uid : botUid,
    baseSeconds: ticket.baseSeconds,
    incrementSeconds: ticket.incrementSeconds,
    rated: false,
    origin: "quickmatch",
    bot: {
      color: botColor,
      persona: await botPersonaFor(matchId, botColor, human, (name) =>
        tx.isNicknameTaken(name, botUid),
      ),
    },
  });
  queueTelemetry(ctx, {
    event: "bot_filled",
    subjectKind: "bot",
    ticketId: ticket.id,
    matchId: match.id,
    valueMs: waitedMs(ctx, ticket),
    meta: ticketMeta(ticket),
  });
  await markMatched(tx, ctx, ticket, match.id);
  return { ...ticket, status: "matched", matchId: match.id };
};

/**
 * Pairs a waiting ticket with another player and, failing that, completes an unrated one with a
 * bot once its wait is over. Rated tickets and rooms never get a bot (`bot-policy.md`).
 */
export const pairOrFill = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  ticket: ChessTicketRecord,
  policy: BotFillPolicy,
): Promise<{ ticket: ChessTicketRecord; botFilled: boolean }> => {
  const paired = await tryPair(tx, ctx, env, ticket);
  if (paired.status !== "waiting" || !chessBotFillDue(paired, policy, ctx.now.getTime())) {
    return { ticket: paired, botFilled: false };
  }
  return { ticket: await fillWithBot(tx, ctx, env, paired), botFilled: true };
};
