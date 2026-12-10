import {
  type ChessMatchRecord,
  type ChessRoomRecord,
  type ChessTicketRecord,
  type ChessTimeControl,
  ROOM_TTL_MS,
  TICKET_TTL_MS,
} from "./contracts";
import { ChessError } from "./errors";
import { ensurePlayer, type OpCtx, startMatch } from "./match-ops";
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

export const newRoomCode = (random: () => number): string => {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET.charAt(pick(random, ROOM_CODE_ALPHABET.length));
  }
  return code;
};

export const createRoom = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  hostUid: string,
  input: ChessTimeControl & { rated: boolean; hostColor: ChessRoomRecord["hostColor"] },
): Promise<ChessRoomRecord> => {
  await ensurePlayer(tx, ctx, hostUid);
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
      createdAt: ctx.now,
    };
    await tx.insertRoom(room);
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

export const createTicket = async (
  tx: ChessTx,
  ctx: OpCtx,
  env: LobbyEnv,
  uid: string,
  input: ChessTimeControl & { rated: boolean },
): Promise<ChessTicketRecord> => {
  const player = await ensurePlayer(tx, ctx, uid);
  for (const stale of await tx.listWaitingTicketsFor(uid)) {
    await tx.updateTicket(stale.id, { status: "cancelled" }, ctx.now);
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
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  await tx.insertTicket(ticket);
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
    return { ...ticket, status: "expired" };
  }
  return ticket;
};

/**
 * Pairs a waiting ticket with the oldest compatible one: same time control
 * and rated flag, ratings within the larger of the two widening windows.
 * Returns the (possibly matched) ticket.
 */
export const tryPair = async (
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
    await tx.updateTicket(candidate.id, { status: "matched", matchId: match.id }, ctx.now);
    await tx.updateTicket(ticket.id, { status: "matched", matchId: match.id }, ctx.now);
    return { ...ticket, status: "matched", matchId: match.id };
  }
  return ticket;
};
