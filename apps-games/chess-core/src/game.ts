import { parseFen, START_FEN, toFen } from "./fen";
import { legalMoves } from "./movegen";
import { makeMove, type Undo, unmakeMove } from "./position";
import { parseSan, toSan } from "./san";
import { gameStatus, isGameOver, resultToken } from "./status";
import {
  clonePosition,
  type GameStatus,
  type Move,
  MoveFlag,
  type Position,
  sameMove,
} from "./types";

export type GameResultToken = "1-0" | "0-1" | "1/2-1/2" | "*";

export interface HistoryEntry {
  readonly move: Move;
  readonly san: string;
  readonly fen: string;
  readonly hash: number;
}

export type PlayErrorCode = "illegal" | "ambiguous" | "syntax" | "promotion-required" | "game-over";

export interface PlayError {
  readonly code: PlayErrorCode;
  readonly message: string;
}

export type PlayResult =
  | { readonly ok: true; readonly entry: HistoryEntry }
  | { readonly ok: false; readonly error: PlayError };

export interface Game {
  readonly initialFen: string;
  position(): Position;
  fen(): string;
  history(): readonly HistoryEntry[];
  hashes(): readonly number[];
  legalMoves(): Move[];
  play(move: Move | string): PlayResult;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  repetitionCount(): number;
  status(): GameStatus;
  result(): GameResultToken;
}

interface Played extends HistoryEntry {
  readonly key: string;
  readonly undo: Undo;
}

export const repetitionKey = (position: Position): string => {
  const fields = toFen(position).split(" ");
  const capturable =
    position.ep >= 0 && legalMoves(position).some((move) => move.flags & MoveFlag.EnPassant);
  return `${fields[0]} ${fields[1]} ${fields[2]} ${capturable ? fields[3] : "-"}`;
};

const publicEntry = (played: Played): HistoryEntry => ({
  move: played.move,
  san: played.san,
  fen: played.fen,
  hash: played.hash,
});

export const createGame = (fen: string = START_FEN): Game => {
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new RangeError(`invalid FEN: ${parsed.error.message}`);
  const position = parsed.position;
  const initialFen = toFen(position);
  const initialHash = position.hash;
  const initialKey = repetitionKey(position);
  const done: Played[] = [];
  let undone: Played[] = [];
  const counts = new Map<string, number>([[initialKey, 1]]);
  let currentKey = initialKey;

  const bump = (key: string, delta: number) => {
    const next = (counts.get(key) ?? 0) + delta;
    if (next <= 0) counts.delete(key);
    else counts.set(key, next);
  };

  const repetitionCount = (): number => counts.get(currentKey) ?? 1;
  const status = (): GameStatus => gameStatus(position, repetitionCount());

  const resolve = (input: Move | string): Move | PlayError => {
    if (typeof input === "string") {
      const result = parseSan(position, input);
      return result.ok ? result.move : result.error;
    }
    const match = legalMoves(position).find((candidate) => sameMove(candidate, input));
    return match ?? { code: "illegal", message: "move is not legal here" };
  };

  const play = (input: Move | string): PlayResult => {
    if (isGameOver(status())) {
      return { ok: false, error: { code: "game-over", message: "the game is over" } };
    }
    const resolved = resolve(input);
    if ("code" in resolved) return { ok: false, error: resolved };
    const san = toSan(position, resolved);
    const undo = makeMove(position, resolved);
    const key = repetitionKey(position);
    bump(key, 1);
    currentKey = key;
    const played: Played = {
      move: resolved,
      san,
      fen: toFen(position),
      hash: position.hash,
      key,
      undo,
    };
    done.push(played);
    undone = [];
    return { ok: true, entry: publicEntry(played) };
  };

  const undo = (): boolean => {
    const last = done.pop();
    if (!last) return false;
    bump(last.key, -1);
    unmakeMove(position, last.move, last.undo);
    currentKey = done[done.length - 1]?.key ?? initialKey;
    undone.push(last);
    return true;
  };

  const redo = (): boolean => {
    const next = undone.pop();
    if (!next) return false;
    const replayed: Played = { ...next, undo: makeMove(position, next.move) };
    bump(replayed.key, 1);
    currentKey = replayed.key;
    done.push(replayed);
    return true;
  };

  return {
    initialFen,
    position: () => clonePosition(position),
    fen: () => toFen(position),
    history: () => done.map(publicEntry),
    hashes: () => [initialHash, ...done.map((entry) => entry.hash)],
    legalMoves: () => legalMoves(position),
    play,
    undo,
    redo,
    canUndo: () => done.length > 0,
    canRedo: () => undone.length > 0,
    repetitionCount,
    status,
    result: () => resultToken(status()),
  };
};
