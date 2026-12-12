import { randomInt } from "node:crypto";
import { START_FEN } from "@web-games/chess-core";
import { deadlineFor } from "./clock";
import {
  type ChessAccountKind,
  type ChessColor,
  type ChessEndReason,
  type ChessMatchEvent,
  type ChessMatchOrigin,
  type ChessMatchRecord,
  type ChessPlayerRecord,
  type ChessResult,
  type ChessTimeControl,
  START_RATING,
} from "./contracts";
import { applyElo } from "./elo";
import type { ChessError } from "./errors";
import { buildPgn, colorToMove, otherColor, plyOf, replay, toCoreColor } from "./game-ops";
import { cannotMate } from "./material";
import { type ChessTx, type NewChessEvent, NicknameTakenError } from "./store";
import { randomDefaultUsername } from "./username";

/** Per-request bookkeeping shared by every operation inside one transaction. */
export interface OpCtx {
  now: Date;
  /** Events appended so far, published after commit. */
  events: ChessMatchEvent[];
  /** Error to raise after the transaction committed (state changes that must persist). */
  deferred: ChessError | null;
}

export const newCtx = (nowMs: number): OpCtx => ({
  now: new Date(nowMs),
  events: [],
  deferred: null,
});

/** Appends the next event of `match` and advances `match.seq` (caller persists the row). */
export const emit = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  event: NewChessEvent,
): Promise<ChessMatchEvent> => {
  match.seq += 1;
  const row = await tx.appendEvent(match.id, match.seq, event, ctx.now);
  ctx.events.push(row);
  return row;
};

export const persist = async (tx: ChessTx, ctx: OpCtx, match: ChessMatchRecord): Promise<void> => {
  const { id: _id, createdAt: _createdAt, ...patch } = match;
  await tx.updateMatch(match.id, patch, ctx.now);
};

const MAX_DEFAULT_NAME_TRIES = 200;

/**
 * Creates the player on first sight with a free generated username (`player####`, or
 * `guest_player####` when the caller knows the account is a guest). Match operations do not know
 * the account kind; the profile endpoints fix the name up later (`normaliseUsername`).
 */
export const ensurePlayer = async (
  tx: ChessTx,
  ctx: OpCtx,
  uid: string,
  kind: ChessAccountKind | null = null,
): Promise<ChessPlayerRecord> => {
  const existing = await tx.getPlayer(uid);
  if (existing) return existing;
  for (let attempt = 0; attempt < MAX_DEFAULT_NAME_TRIES; attempt++) {
    const nickname = randomDefaultUsername(kind, () => randomInt(0, 10_000));
    if (await tx.isNicknameTaken(nickname, uid)) continue;
    try {
      return await tx.insertPlayerIfMissing({
        uid,
        nickname,
        rating: START_RATING,
        games: 0,
        createdAt: ctx.now,
        updatedAt: ctx.now,
      });
    } catch (error) {
      if (!(error instanceof NicknameTakenError)) throw error;
    }
  }
  throw new Error("no free default username");
};

export interface StartMatchInput extends ChessTimeControl {
  id: string;
  whiteUid: string;
  blackUid: string;
  rated: boolean;
  origin: ChessMatchOrigin;
}

/** Creates the match row and its first (`started`) event. */
export const startMatch = async (
  tx: ChessTx,
  ctx: OpCtx,
  input: StartMatchInput,
): Promise<ChessMatchRecord> => {
  const white = await ensurePlayer(tx, ctx, input.whiteUid);
  const black = await ensurePlayer(tx, ctx, input.blackUid);
  const startMs = input.baseSeconds * 1000;
  const match: ChessMatchRecord = {
    id: input.id,
    whiteUid: input.whiteUid,
    blackUid: input.blackUid,
    baseSeconds: input.baseSeconds,
    incrementSeconds: input.incrementSeconds,
    status: "active",
    result: null,
    reason: null,
    fen: START_FEN,
    movesUci: "",
    pgn: "",
    whiteMs: startMs,
    blackMs: startMs,
    turnStartedAt: ctx.now,
    deadlineAt: new Date(deadlineFor(input.baseSeconds, 0, startMs, ctx.now.getTime()) ?? 0),
    seq: 0,
    rated: input.rated,
    origin: input.origin,
    drawOfferBy: null,
    rematchOfferBy: null,
    rematchMatchId: null,
    whiteRatingBefore: white.rating,
    blackRatingBefore: black.rating,
    whiteRatingAfter: null,
    blackRatingAfter: null,
    createdAt: ctx.now,
    updatedAt: ctx.now,
  };
  await tx.insertMatch({ ...match, seq: 0 });
  await emit(tx, ctx, match, {
    type: "started",
    actorUid: null,
    payload: {
      white: { uid: white.uid, nickname: white.nickname, rating: white.rating },
      black: { uid: black.uid, nickname: black.nickname, rating: black.rating },
      baseSeconds: input.baseSeconds,
      incrementSeconds: input.incrementSeconds,
      rated: input.rated,
      origin: input.origin,
    },
  });
  await persist(tx, ctx, match);
  return match;
};

export interface Ending {
  status: "finished" | "aborted";
  result: ChessResult | null;
  reason: ChessEndReason;
}

/**
 * Terminal transition: updates status/result, settles Elo for rated finished
 * games, appends the `ended` event and persists the row.
 */
export const endMatch = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  ending: Ending,
): Promise<void> => {
  match.status = ending.status;
  match.result = ending.result;
  match.reason = ending.reason;
  match.deadlineAt = null;
  match.drawOfferBy = null;
  let ratings: Record<string, unknown> | null = null;
  const settles = ending.status === "finished" && ending.result !== null && match.rated;
  let white: Awaited<ReturnType<ChessTx["getPlayer"]>>;
  let black: Awaited<ReturnType<ChessTx["getPlayer"]>>;
  if (settles) {
    // Lock both rows in ascending uid order before the read-modify-write so two
    // endings for one player serialise (no lost update) and cannot deadlock.
    const whiteFirst = match.whiteUid < match.blackUid;
    const first = await tx.getPlayerForUpdate(whiteFirst ? match.whiteUid : match.blackUid);
    const second = await tx.getPlayerForUpdate(whiteFirst ? match.blackUid : match.whiteUid);
    white = whiteFirst ? first : second;
    black = whiteFirst ? second : first;
  } else {
    white = await tx.getPlayer(match.whiteUid);
    black = await tx.getPlayer(match.blackUid);
  }
  if (settles && ending.result && white && black) {
    const outcome = applyElo(
      { rating: white.rating, games: white.games },
      { rating: black.rating, games: black.games },
      ending.result,
    );
    await tx.updatePlayer(white.uid, outcome.white, ctx.now);
    await tx.updatePlayer(black.uid, outcome.black, ctx.now);
    match.whiteRatingAfter = outcome.white.rating;
    match.blackRatingAfter = outcome.black.rating;
    ratings = {
      white: { before: white.rating, after: outcome.white.rating, delta: outcome.white.delta },
      black: { before: black.rating, after: outcome.black.rating, delta: outcome.black.delta },
    };
  }
  match.pgn = buildPgn(
    replay(match),
    {
      white: white?.nickname ?? "White",
      black: black?.nickname ?? "Black",
      date: match.createdAt,
    },
    ending.result ?? "*",
  );
  await emit(tx, ctx, match, {
    type: "ended",
    actorUid: null,
    payload: { status: ending.status, result: ending.result, reason: ending.reason, ratings },
  });
  await persist(tx, ctx, match);
};

export const winnerResult = (winner: ChessColor): ChessResult =>
  winner === "white" ? "1-0" : "0-1";

/**
 * Lazy timeout: when the stored deadline has passed, aborts a game nobody
 * started (fewer than two plies) or flags the side to move. A flag against a
 * side that cannot be mated is a draw (FIDE 6.9). Returns true when it ended
 * the match.
 */
export const applyTimeout = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
): Promise<boolean> => {
  if (match.status !== "active" || !match.deadlineAt) return false;
  if (match.deadlineAt.getTime() > ctx.now.getTime()) return false;
  if (plyOf(match) < 2) {
    await endMatch(tx, ctx, match, {
      status: "aborted",
      result: null,
      reason: "first_move_timeout",
    });
    return true;
  }
  const loser = colorToMove(match);
  const winner = otherColor(loser);
  if (loser === "white") match.whiteMs = 0;
  else match.blackMs = 0;
  const position = replay(match).position();
  if (cannotMate(position, toCoreColor(winner))) {
    await endMatch(tx, ctx, match, {
      status: "finished",
      result: "1/2-1/2",
      reason: "timeout_vs_insufficient",
    });
  } else {
    await endMatch(tx, ctx, match, {
      status: "finished",
      result: winnerResult(winner),
      reason: "timeout",
    });
  }
  return true;
};
