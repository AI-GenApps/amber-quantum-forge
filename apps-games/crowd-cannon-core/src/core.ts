import {
  type GameCore,
  type GameEvent,
  IllegalMoveError,
  type ReplayFailure,
  type ReplayResult,
  type StepResult,
} from "@web-games/arcade-contract";
import { cloneBattle, createBattle } from "./battle";
import { GAME_ID, LEVEL_COUNT, MAX_MOVES, PLAYING, WON } from "./constants";
import { levelOf, levelSeed } from "./levels";
import { dailyLoadout, dailySeed, generateLevel } from "./levels/daily";
import { EMPTY_LOADOUT, isLoadout } from "./loadout";
import { decodeMoves, encodeMoves, inputOf, isMove, type Move } from "./moves";
import { emptySave, SAVE_VERSION, type Save, validateSave } from "./save";
import { step } from "./step";
import type { Battle, Level, Loadout } from "./types";

/** Options of a game: plain JSON values, so a replay can be stored with its log. */
export type Options = Readonly<Record<string, string | number | boolean>>;

export const DAILY_OPTIONS: Options = { mode: "daily" };

const LOADOUT_KEYS = Object.keys(EMPTY_LOADOUT) as (keyof Loadout)[];

/** The options of a campaign run: level and loadout as flat numbers. */
export const levelOptions = (level: number, loadout: Loadout): Options => ({
  mode: "level",
  level,
  ...loadout,
});

/** The level and loadout the options and the seed stand for. Throws `RangeError` on bad options. */
export const resolveOptions = (
  seed: number,
  options: Options | undefined,
): { level: Level; loadout: Loadout } => {
  const mode = options?.mode ?? "level";
  if (mode === "daily") return { level: generateLevel(seed), loadout: dailyLoadout(seed) };
  if (mode !== "level") throw new RangeError("unknown mode");
  const id = options?.level ?? 1;
  if (typeof id !== "number" || !Number.isInteger(id) || id < 1 || id > LEVEL_COUNT) {
    throw new RangeError("unknown level");
  }
  const loadout = { ...EMPTY_LOADOUT };
  for (const key of LOADOUT_KEYS) {
    const value = options?.[key];
    if (value !== undefined) (loadout as Record<string, number>)[key] = value as number;
  }
  if (!isLoadout(loadout)) throw new RangeError("invalid loadout");
  return { level: levelOf(id), loadout };
};

export const newGame = (seed: number, options?: Options): Battle => {
  const { level, loadout } = resolveOptions(seed, options);
  return createBattle(level, loadout, seed);
};

/** Runs one segment on a battle in place (stops early when the run ends). */
export const runMove = (b: Battle, move: Move): void => {
  for (let t = 0; t < move.ticks && b.status === PLAYING; t += 1) step(b, inputOf(move, t));
};

export const isOver = (state: Battle): boolean => state.status !== PLAYING;

/**
 * The score of a state: a lost or unfinished run scores 0, a win scores
 * `1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity` (game-design.md section 8).
 */
export const scoreOf = (state: Battle): number =>
  state.status === WON
    ? 1000 +
      Math.max(0, 7200 - state.endTick) +
      5 * state.survivors +
      1000 * state.stars +
      50 * state.integrity
    : 0;

/** The tick the tower fell on (lower is better); 0 for a lost or unfinished run. */
export const bestOf = (state: Battle): number => (state.status === WON ? state.endTick : 0);

export const applyMove = (state: Battle, move: Move): StepResult<Battle, GameEvent> => {
  if (!isMove(move) || state.status !== PLAYING) throw new IllegalMoveError();
  const next = cloneBattle(state);
  runMove(next, move);
  next.events.length = 0;
  return {
    state: next,
    events: next.status === PLAYING ? [] : [{ type: next.status === WON ? "won" : "lost" }],
  };
};

/**
 * A few representative moves (the space of all of them is every aim, length and tap): hold the aim,
 * hold the other side, call the champion. Empty exactly when the run is over.
 */
export const legalMoves = (state: Battle): readonly Move[] => {
  if (state.status !== PLAYING) return [];
  const aim = Math.round(((state.cx / 256 - 60) * 1023) / 880);
  return [
    { ticks: 31, aimX: Math.max(0, Math.min(1023, aim)), swap: false, fireChampion: false },
    { ticks: 15, aimX: 0, swap: false, fireChampion: false },
    { ticks: 15, aimX: 1023, swap: false, fireChampion: false },
    { ticks: 1, aimX: Math.max(0, Math.min(1023, aim)), swap: true, fireChampion: true },
  ];
};

const failure = (reason: ReplayFailure, movesCount: number): ReplayResult => ({
  valid: false,
  finished: false,
  score: 0,
  best: 0,
  movesCount,
  reason,
});

/**
 * Replays a whole run from its seed on one battle (no per-move copies). Never throws: bad seeds,
 * bad options and malformed or surplus moves come back as `valid: false` with a reason.
 */
export const replay = (seed: number, moves: readonly Move[], options?: Options): ReplayResult => {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return failure("bad_seed", 0);
  if (!Array.isArray(moves) || moves.length > MAX_MOVES) return failure("too_long", 0);
  let battle: Battle;
  try {
    battle = newGame(seed, options);
  } catch {
    return failure("bad_seed", 0);
  }
  let applied = 0;
  for (const move of moves) {
    if (battle.status !== PLAYING) return failure("move_after_end", applied);
    if (!isMove(move)) return failure("illegal_move", applied);
    runMove(battle, move);
    applied += 1;
  }
  return {
    valid: true,
    finished: battle.status !== PLAYING,
    score: scoreOf(battle),
    best: bestOf(battle),
    movesCount: applied,
  };
};

export { dailySeed };

/** The seed of a campaign level run. */
export const campaignSeed = levelSeed;

export const core: GameCore<Battle, Move, Save, Options, GameEvent> = {
  gameId: GAME_ID,
  saveVersion: SAVE_VERSION,
  dailyOptions: DAILY_OPTIONS,
  newGame,
  applyMove,
  legalMoves,
  isOver,
  scoreOf,
  bestOf,
  replay,
  encodeMoves,
  decodeMoves,
  emptySave,
  validateSave,
  dailySeed,
};

/**
 * What a server does with a submitted run: replay the encoded log on the board of `seed` and accept
 * it only when it is a valid, finished, won run whose recomputed score is exactly the claimed one.
 */
export const verifyClaim = (
  seed: number,
  encodedMoves: string,
  claimedScore: number,
  options?: Options,
): { readonly ok: boolean; readonly reason: string; readonly score: number } => {
  const decoded = decodeMoves(encodedMoves);
  if (!decoded.ok) return { ok: false, reason: "bad_encoding", score: 0 };
  const result = replay(seed, decoded.moves, options);
  if (!result.valid) return { ok: false, reason: result.reason ?? "invalid", score: 0 };
  if (!result.finished) return { ok: false, reason: "unfinished", score: 0 };
  if (result.score <= 0) return { ok: false, reason: "not_won", score: 0 };
  if (result.score !== claimedScore)
    return { ok: false, reason: "score_mismatch", score: result.score };
  return { ok: true, reason: "ok", score: result.score };
};
