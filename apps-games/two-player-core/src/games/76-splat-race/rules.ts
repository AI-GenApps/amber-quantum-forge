import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { paint } from "./paint";
import {
  BOARD_H,
  BOARD_W,
  BRUSH_RADIUS,
  CELL_COUNT,
  MAX_SPEED,
  type Point,
  ROUND_STEPS,
  type SplatAction,
  type SplatState,
  type SplatView,
} from "./types";

const STILL: Point = { x: 0, y: 0 };

export const initSplat = (): SplatState => ({
  tick: 0,
  board: new Uint8Array(CELL_COUNT),
  stamp: new Uint16Array(CELL_COUNT),
  rollers: {
    p1: { x: BOARD_W / 2, y: BOARD_H - BRUSH_RADIUS },
    p2: { x: BOARD_W / 2, y: BRUSH_RADIUS },
  },
  sticks: { p1: STILL, p2: STILL },
  cells: { p1: 0, p2: 0 },
  done: false,
});

const inRange = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= -1 && value <= 1;

const isStick = (action: unknown): action is SplatAction => {
  if (typeof action !== "object" || action === null) return false;
  const stick = action as SplatAction;
  return stick.type === "stick" && inRange(stick.x) && inRange(stick.y);
};

/** A stick position from -1 to 1 on both axes is legal while the round runs. */
export const isLegalStick = (state: SplatState, _seat: Seat, action: SplatAction): boolean =>
  !state.done && isStick(action);

export const applyStick = (state: SplatState, seat: Seat, action: SplatAction): SplatState => {
  if (!isLegalStick(state, seat, action)) throw new Error(`splat race: ${seat} sent a bad stick`);
  return { ...state, sticks: { ...state.sticks, [seat]: { x: action.x, y: action.y } } };
};

/**
 * Maps a stick from a seat's own frame to board coordinates: seat 1 is the bottom of the board
 * (its up is board up), seat 2's frame is turned half a turn, so its vector is negated.
 */
export const boardVector = (seat: Seat, stick: Point): Point =>
  seat === "p1" ? { x: stick.x, y: stick.y } : { x: -stick.x, y: -stick.y };

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

/** The roller after one step of the held stick: speed up to 7 cells a second, kept on the board. */
const move = (at: Point, seat: Seat, stick: Point): Point => {
  const vector = boardVector(seat, stick);
  const length = Math.hypot(vector.x, vector.y);
  const scale = length > 1 ? 1 / length : 1;
  return {
    x: clamp(at.x + vector.x * scale * MAX_SPEED, 0, BOARD_W),
    y: clamp(at.y + vector.y * scale * MAX_SPEED, 0, BOARD_H),
  };
};

/** One fixed step: both rollers move, paint, and the round ends after 45 s. */
export const stepSplat = (state: SplatState): SplatState => {
  if (state.done) return state;
  const tick = state.tick + 1;
  const rollers = {
    p1: move(state.rollers.p1, "p1", state.sticks.p1),
    p2: move(state.rollers.p2, "p2", state.sticks.p2),
  };
  const painted = paint(state, rollers, tick);
  return { ...state, ...painted, tick, rollers, done: tick >= ROUND_STEPS };
};

/** The seat with more painted cells wins the round; equal cells is a drawn round. */
export const outcomeOf = (state: SplatState): RoundOutcome | null => {
  if (!state.done) return null;
  if (state.cells.p1 === state.cells.p2) return { winner: "draw" };
  return { winner: state.cells.p1 > state.cells.p2 ? "p1" : "p2" };
};

export const sharesOf = (state: SplatState): PerSeat<number> => ({
  p1: state.cells.p1 / CELL_COUNT,
  p2: state.cells.p2 / CELL_COUNT,
});

export const viewOf = (state: SplatState, seat: Seat): SplatView => ({
  you: seat,
  tick: state.tick,
  remaining: ROUND_STEPS - state.tick,
  board: state.board,
  stamp: state.stamp,
  rollers: state.rollers,
  stick: state.sticks[seat],
  cells: state.cells,
  shares: sharesOf(state),
  done: state.done,
});
