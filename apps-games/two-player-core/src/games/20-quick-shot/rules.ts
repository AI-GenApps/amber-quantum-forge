import { createTimingBar, timingPosition } from "../../kits/aim";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { drift, heightOf, initialBoards, pointsOf, radiusOf, spawnBoard } from "./boards";
import {
  AUTO_LOCK_TICKS,
  GUARD_TICKS,
  HEIGHT,
  HEIGHT_PERIOD,
  HIT_PAD,
  RECOVERY_TICKS,
  RESPAWN_TICKS,
  ROWS,
  SIDE_PERIOD,
  WIDTH,
  WIN_POINTS,
} from "./constants";
import type { Board, QuickAction, QuickState, QuickView, Range, Shot } from "./types";

const bar = (period: number, startTick: number) =>
  createTimingBar({ period, center: 0.5, perfectWidth: 0.1, goodWidth: 0.2, startTick });

/** The sideways line: x in range points at `tick`, for a sweep that began at `stageStart`. */
export const sweepX = (stageStart: number, tick: number): number =>
  WIDTH * timingPosition(bar(SIDE_PERIOD, stageStart), tick);

/** The height line: height in range points at `tick` (0 is the bottom). */
export const sweepY = (stageStart: number, tick: number): number =>
  HEIGHT * timingPosition(bar(HEIGHT_PERIOD, stageStart), tick);

const newRange = (plan: number): Range => ({
  boards: initialBoards(plan),
  pending: [],
  spawned: 4,
  stage: 1,
  stageStart: 0,
  lockedX: null,
  recoveryUntil: 0,
  lastShot: null,
});

export const initQuick = (firstSeat: Seat, plan: number): QuickState => ({
  tick: 0,
  plan,
  firstSeat,
  ranges: { p1: newRange(plan), p2: newRange(plan) },
  points: { p1: 0, p2: 0 },
  suddenDeath: false,
  winner: null,
});

export const isLegalLock = (state: QuickState, seat: Seat, action: QuickAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  action.type === "lock" &&
  state.tick >= state.ranges[seat].recoveryUntil;

/** The board a shot at (x, height) hits: the nearest centre within its radius plus the pad. */
export const targetAt = (boards: readonly Board[], x: number, height: number): Board | null => {
  let best: Board | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const board of boards) {
    const distance = Math.hypot(board.x - x, heightOf(board) - height);
    if (distance <= radiusOf(board) + HIT_PAD && distance < bestDistance) {
      best = board;
      bestDistance = distance;
    }
  }
  return best;
};

const fire = (state: QuickState, seat: Seat, x: number, height: number): QuickState => {
  const range = state.ranges[seat];
  const hit = targetAt(range.boards, x, height);
  const shot: Shot = { x, y: height, tick: state.tick, hit: hit?.id ?? null };
  const missed = hit === null;
  const next: Range = {
    ...range,
    boards: hit ? range.boards.filter((board) => board.id !== hit.id) : range.boards,
    pending: hit ? [...range.pending, state.tick + RESPAWN_TICKS] : range.pending,
    stage: 1,
    stageStart: missed ? state.tick + RECOVERY_TICKS : state.tick,
    lockedX: null,
    recoveryUntil: missed ? state.tick + RECOVERY_TICKS : range.recoveryUntil,
    lastShot: shot,
  };
  const points = state.points[seat] + (hit ? pointsOf(hit) : 0);
  const won = hit !== null && (points >= WIN_POINTS || state.suddenDeath);
  return {
    ...state,
    ranges: { ...state.ranges, [seat]: next },
    points: { ...state.points, [seat]: points },
    winner: won ? seat : null,
  };
};

/** A lock: stage 1 fixes the sideways line, stage 2 fixes the height and fires. */
export const applyLock = (state: QuickState, seat: Seat): QuickState => {
  const range = state.ranges[seat];
  if (range.stage === 1) {
    const lockedX = sweepX(range.stageStart, state.tick);
    const next: Range = { ...range, stage: 2, stageStart: state.tick, lockedX };
    return { ...state, ranges: { ...state.ranges, [seat]: next } };
  }
  return fire(state, seat, range.lockedX ?? 0, sweepY(range.stageStart, state.tick));
};

/** Boards drift one step; boards whose respawn time has come appear at a free row. */
const driftRange = (range: Range, plan: number, tick: number): Range => {
  let next: Range = { ...range, boards: range.boards.map(drift) };
  for (const at of range.pending) {
    if (at > tick) continue;
    const taken = new Set(next.boards.map((board) => board.row));
    const free = ROWS.map((_, row) => row).filter((row) => !taken.has(row));
    next = {
      ...next,
      boards: [...next.boards, spawnBoard(plan, next.spawned, free)],
      pending: next.pending.filter((other) => other !== at),
      spawned: next.spawned + 1,
    };
  }
  return next;
};

const autoLock = (state: QuickState, seat: Seat): QuickState => {
  const range = state.ranges[seat];
  const due = state.tick >= state.ranges[seat].recoveryUntil;
  return due && state.tick - range.stageStart >= AUTO_LOCK_TICKS ? applyLock(state, seat) : state;
};

const guard = (state: QuickState): QuickState => {
  if (state.winner !== null || state.suddenDeath || state.tick < GUARD_TICKS) return state;
  const { p1, p2 } = state.points;
  if (p1 === p2) return { ...state, suddenDeath: true };
  return { ...state, winner: p1 > p2 ? "p1" : "p2" };
};

export const stepQuick = (state: QuickState): QuickState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  let next: QuickState = {
    ...state,
    tick,
    ranges: {
      p1: driftRange(state.ranges.p1, state.plan, tick),
      p2: driftRange(state.ranges.p2, state.plan, tick),
    },
  };
  for (const seat of [state.firstSeat, otherSeat(state.firstSeat)]) {
    if (next.winner === null) next = autoLock(next, seat);
  }
  return guard(next);
};

export const outcomeOf = (state: QuickState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: QuickState): PerSeat<number> => state.points;

export const viewOf = (state: QuickState, seat: Seat): QuickView => {
  const range = state.ranges[seat];
  const marker =
    range.stage === 1 ? sweepX(range.stageStart, state.tick) : sweepY(range.stageStart, state.tick);
  return {
    you: seat,
    tick: state.tick,
    range,
    marker,
    points: state.points,
    suddenDeath: state.suddenDeath,
    winner: state.winner,
  };
};
