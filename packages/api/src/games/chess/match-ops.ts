import { randomInt } from "node:crypto";
import type { MatchEndReason, MatchTelemetryEvent } from "@repo/match-core";
import { type Game, type HistoryEntry, START_FEN } from "@web-games/chess-core";
import { botDifficultyLabel, hasBot } from "./bot-seat";
import { deadlineFor } from "./clock";
import {
  ABANDON_RATED_MIN_PLIES,
  type ChessAccountKind,
  type ChessBotPersona,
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
import { CHESS_GAME_ID, inactivityDeadlineMs } from "./deadlines";
import { applyElo } from "./elo";
import type { ChessError } from "./errors";
import {
  buildPgn,
  colorToMove,
  endOfGame,
  otherColor,
  plyOf,
  replay,
  toCoreColor,
} from "./game-ops";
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
  /** Lifecycle telemetry queued by the operations, recorded in the same transaction. */
  telemetry: MatchTelemetryEvent[];
  /** Rows the transaction wrote; their deadline rows are rewritten before commit. */
  touched: { matches: Set<string>; tickets: Set<string>; rooms: Set<string> };
}

export const newCtx = (nowMs: number): OpCtx => ({
  now: new Date(nowMs),
  events: [],
  deferred: null,
  telemetry: [],
  touched: { matches: new Set(), tickets: new Set(), rooms: new Set() },
});

/** Queues a lifecycle telemetry event (a person's unless `subjectKind` says the bot's). */
type QueuedEvent<T = MatchTelemetryEvent> = T extends unknown
  ? Omit<T, "gameId" | "subjectKind"> & { subjectKind?: MatchTelemetryEvent["subjectKind"] }
  : never;

export const queueTelemetry = (ctx: OpCtx, event: QueuedEvent): void => {
  ctx.telemetry.push({
    gameId: CHESS_GAME_ID,
    subjectKind: "human",
    ...event,
  } as MatchTelemetryEvent);
};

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
  /** A server bot's seat: its colour (whose uid is a bot seat uid) and persona. Unrated only. */
  bot?: { color: ChessColor; persona: ChessBotPersona };
}

/** A seat as shown to everyone: a person's profile, or a bot's persona (indistinguishable). */
interface SeatProfile {
  uid: string;
  nickname: string;
  rating: number;
}

/** Creates the match row and its first (`started`) event. */
export const startMatch = async (
  tx: ChessTx,
  ctx: OpCtx,
  input: StartMatchInput,
): Promise<ChessMatchRecord> => {
  if (input.bot && input.rated) throw new Error("a bot never plays a rated match");
  const seat = async (color: ChessColor, uid: string): Promise<SeatProfile> =>
    input.bot?.color === color
      ? { uid, nickname: input.bot.persona.name, rating: input.bot.persona.rating }
      : ensurePlayer(tx, ctx, uid);
  const white = await seat("white", input.whiteUid);
  const black = await seat("black", input.blackUid);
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
    botColor: input.bot?.color ?? null,
    botPersona: input.bot?.persona ?? null,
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
  queueTelemetry(ctx, {
    event: "match_started",
    matchId: match.id,
    meta: { origin: input.origin, rated: input.rated, botSeats: input.bot ? 1 : 0 },
  });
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
  // A bot match is never rated (belt and braces: `startMatch` refuses a rated one), and a game
  // abandoned within its first moves does not move anyone's rating either.
  const settles =
    ending.status === "finished" &&
    ending.result !== null &&
    match.rated &&
    !hasBot(match) &&
    !(ending.reason === "abandoned" && plyOf(match) < ABANDON_RATED_MIN_PLIES);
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
    // A bot seat has no player row; its persona name stands in for the PGN header.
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
      white:
        white?.nickname ?? (match.botColor === "white" ? match.botPersona?.name : null) ?? "White",
      black:
        black?.nickname ?? (match.botColor === "black" ? match.botPersona?.name : null) ?? "Black",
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
  queueTelemetry(ctx, {
    event: "match_ended",
    matchId: match.id,
    reason: endReasonOf(ending.reason),
    valueMs: Math.max(0, ctx.now.getTime() - match.createdAt.getTime()),
    meta: {
      origin: match.origin,
      rated: match.rated,
      botSeats: hasBot(match) ? 1 : 0,
      ...botOutcomeMeta(match, ending.result),
    },
  });
};

/**
 * What the admin page needs to tune the bot personas: the bot's strength band and whether the
 * human won (a draw or an aborted game leaves `humanWon` out). Server only.
 */
const botOutcomeMeta = (
  match: ChessMatchRecord,
  result: ChessResult | null,
): { botDifficulty?: string; humanWon?: boolean } => {
  if (!hasBot(match)) return {};
  const botDifficulty = botDifficultyLabel(match.botPersona?.rating ?? 1200);
  if (result !== "1-0" && result !== "0-1") return { botDifficulty };
  const winner: ChessColor = result === "1-0" ? "white" : "black";
  return { botDifficulty, humanWon: winner !== match.botColor };
};

/** The match-service end reason of a chess end reason (resigning is still a completed game). */
const endReasonOf = (reason: ChessEndReason): MatchEndReason => {
  switch (reason) {
    case "timeout":
    case "timeout_vs_insufficient":
      return "timeout";
    case "aborted":
    case "first_move_timeout":
      return "aborted";
    case "abandoned":
      return "abandoned";
    default:
      return "completed";
  }
};

export interface CommittedMove {
  /** The mover: a person's uid, or a bot seat's uid. */
  uid: string;
  color: ChessColor;
  uci: string;
  /** Plies played before this move. */
  ply: number;
  /** The rules engine after it played the move (its status decides whether the game ended). */
  game: Game;
  entry: HistoryEntry;
  /** The mover's remaining ms after the move (increment included). */
  remainingMs: number;
  /** Client idempotency id (people only). */
  clientId?: string;
}

/**
 * Stores a validated move: moves list, FEN, the mover's clock, the next deadline, the `move`
 * event and, when the rules engine says the game is over, the ending. Shared by a person's move
 * (`submitMove`) and a bot's (`applyBotMove`); `ctx.now` is when the move happened.
 */
export const commitMove = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  move: CommittedMove,
): Promise<void> => {
  match.movesUci = match.movesUci === "" ? move.uci : `${match.movesUci} ${move.uci}`;
  match.fen = move.entry.fen;
  if (move.color === "white") match.whiteMs = move.remainingMs;
  else match.blackMs = move.remainingMs;
  match.turnStartedAt = ctx.now;
  match.drawOfferBy = null;
  const nextMoverMs = move.color === "white" ? match.blackMs : match.whiteMs;
  const deadline = deadlineFor(match.baseSeconds, move.ply + 1, nextMoverMs, ctx.now.getTime());
  match.deadlineAt = deadline === null ? null : new Date(deadline);
  await emit(tx, ctx, match, {
    type: "move",
    actorUid: move.uid,
    clientId: move.clientId,
    payload: {
      uci: move.uci,
      san: move.entry.san,
      color: move.color,
      ply: move.ply + 1,
      fen: move.entry.fen,
      whiteMs: match.whiteMs,
      blackMs: match.blackMs,
    },
  });
  const end = endOfGame(move.game.status());
  if (end) await endMatch(tx, ctx, match, { status: "finished", ...end });
  else await persist(tx, ctx, match);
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
  if (match.status !== "active") return false;
  if (!match.deadlineAt) return applyInactivity(tx, ctx, match);
  if (match.deadlineAt.getTime() > ctx.now.getTime()) return false;
  queueTelemetry(ctx, { event: "turn_timeout", matchId: match.id });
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

/**
 * An untimed game (no clock to flag) nobody moved in for `UNTIMED_INACTIVITY_MS` ends as
 * `abandoned`, won by the player who is not on move; fewer than `ABANDON_RATED_MIN_PLIES` plies
 * leave the ratings alone (`endMatch`). Timed games never reach it: their clock decides.
 */
const applyInactivity = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
): Promise<boolean> => {
  const due = inactivityDeadlineMs(match);
  if (due === null || due > ctx.now.getTime()) return false;
  queueTelemetry(ctx, { event: "turn_timeout", matchId: match.id });
  await endMatch(tx, ctx, match, {
    status: "finished",
    result: winnerResult(otherColor(colorToMove(match))),
    reason: "abandoned",
  });
  return true;
};
