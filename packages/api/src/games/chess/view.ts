import { isBotColor } from "./bot-seat";
import { clockRunning } from "./clock";
import {
  type ChessColor,
  type ChessMatchRecord,
  type ChessMatchWire,
  type ChessPlayerRecord,
  type ChessProfileWire,
  type ChessRoomRecord,
  type ChessRoomWire,
  type ChessTicketRecord,
  type ChessTicketWire,
  MATCH_WINDOW_BASE,
  MATCH_WINDOW_MAX,
  MATCH_WINDOW_STEP,
  MATCH_WINDOW_STEP_MS,
  PROVISIONAL_GAMES,
  TICKET_TTL_MS,
} from "./contracts";
import { matchWindow } from "./elo";
import { colorOf, colorToMove, movesOf, plyOf } from "./game-ops";
import { ensurePlayer, type OpCtx } from "./match-ops";
import type { ChessTx } from "./store";

export const profileToWire = (player: ChessPlayerRecord): ChessProfileWire => ({
  uid: player.uid,
  nickname: player.nickname,
  rating: player.rating,
  games: player.games,
  provisional: player.games < PROVISIONAL_GAMES,
});

const colorForUid = (match: ChessMatchRecord, uid: string | null): ChessColor | null =>
  uid === null ? null : colorOf(match, uid);

export const matchToWire = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  viewerUid: string | null,
): Promise<ChessMatchWire> => {
  // A bot seat has no player row: its persona is shown like any person's profile.
  const seat = async (color: ChessColor, uid: string) => {
    if (!isBotColor(match, color)) return ensurePlayer(tx, ctx, uid);
    // Never invent a player row (visible to leaderboards and search) for a seat without a persona.
    if (!match.botPersona)
      throw new Error(`chess match ${match.id} has a bot seat without persona`);
    return { uid, nickname: match.botPersona.name };
  };
  const white = await seat("white", match.whiteUid);
  const black = await seat("black", match.blackUid);
  const ply = plyOf(match);
  const ratingChange =
    match.whiteRatingAfter !== null && match.blackRatingAfter !== null
      ? {
          white: match.whiteRatingAfter - match.whiteRatingBefore,
          black: match.blackRatingAfter - match.blackRatingBefore,
        }
      : null;
  return {
    id: match.id,
    seq: match.seq,
    status: match.status,
    result: match.result,
    reason: match.reason,
    rated: match.rated,
    origin: match.origin,
    timeControl: { baseSeconds: match.baseSeconds, incrementSeconds: match.incrementSeconds },
    white: { uid: white.uid, nickname: white.nickname, rating: match.whiteRatingBefore },
    black: { uid: black.uid, nickname: black.nickname, rating: match.blackRatingBefore },
    yourColor: viewerUid === null ? null : colorOf(match, viewerUid),
    turn: colorToMove(match),
    fen: match.fen,
    moves: movesOf(match),
    pgn: match.pgn,
    clock: {
      whiteMs: match.whiteMs,
      blackMs: match.blackMs,
      running: match.status === "active" && clockRunning(match.baseSeconds, ply),
      turnStartedAt: match.turnStartedAt.toISOString(),
      deadlineAt: match.deadlineAt ? match.deadlineAt.toISOString() : null,
      serverNow: ctx.now.toISOString(),
    },
    drawOfferBy: colorForUid(match, match.drawOfferBy),
    rematch: {
      offeredBy: colorForUid(match, match.rematchOfferBy),
      matchId: match.rematchMatchId,
    },
    ratingChange,
    createdAt: match.createdAt.toISOString(),
  };
};

export const roomToWire = async (
  tx: ChessTx,
  ctx: OpCtx,
  room: ChessRoomRecord,
  inviteBaseUrl: string | null,
): Promise<ChessRoomWire> => {
  const host = await ensurePlayer(tx, ctx, room.hostUid);
  return {
    code: room.code,
    status: room.status,
    host: { uid: host.uid, nickname: host.nickname },
    timeControl: { baseSeconds: room.baseSeconds, incrementSeconds: room.incrementSeconds },
    rated: room.rated,
    hostColor: room.hostColor,
    matchId: room.matchId,
    expiresAt: room.expiresAt.toISOString(),
    invite: {
      v: 1,
      game: "chess",
      code: room.code,
      path: `/join/${room.code}`,
      url: inviteBaseUrl ? `${inviteBaseUrl}?room=${room.code}` : null,
    },
  };
};

export const ticketWindow = (ticket: ChessTicketRecord, nowMs: number): number =>
  matchWindow(
    nowMs - ticket.createdAt.getTime(),
    MATCH_WINDOW_BASE,
    MATCH_WINDOW_STEP,
    MATCH_WINDOW_STEP_MS,
    MATCH_WINDOW_MAX,
  );

export const ticketToWire = (ticket: ChessTicketRecord, nowMs: number): ChessTicketWire => ({
  id: ticket.id,
  status: ticket.status,
  matchId: ticket.matchId,
  timeControl: { baseSeconds: ticket.baseSeconds, incrementSeconds: ticket.incrementSeconds },
  rated: ticket.rated,
  rating: ticket.rating,
  window: ticketWindow(ticket, nowMs),
  expiresAt: new Date(ticket.createdAt.getTime() + TICKET_TTL_MS).toISOString(),
});
