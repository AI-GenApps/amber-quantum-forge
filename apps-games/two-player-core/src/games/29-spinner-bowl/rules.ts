import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { GUARD_TICKS, START_OFFSET, STICK_TOLERANCE } from "./constants";
import { turn } from "./frame";
import { bump, fromCentre, radiusAt, steerStep } from "./physics";
import type { Spinner, SpinnerAction, SpinnerEvent, SpinnerState, SpinnerView, Vec } from "./types";

const REST: Vec = { x: 0, y: 0 };

const startOf = (seat: Seat): Spinner => ({
  x: 0,
  y: seat === "p1" ? -START_OFFSET : START_OFFSET,
  vx: 0,
  vy: 0,
  stick: REST,
});

export const initSpinners = (): SpinnerState => ({
  tick: 0,
  spinners: { p1: startOf("p1"), p2: startOf("p2") },
  radius: radiusAt(0),
  fallen: { p1: false, p2: false },
  winner: null,
  events: [],
});

const isStickValue = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1 + STICK_TOLERANCE;

export const isLegal = (state: SpinnerState, seat: Seat, action: SpinnerAction): boolean => {
  if (state.winner !== null || !SEATS.includes(seat)) return false;
  if (action === null || typeof action !== "object" || action.seat !== seat) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && isStickValue(action.x) && isStickValue(action.y);
};

/** Length of the stick vector is clamped to 1, so a diagonal full throw is no faster. */
const clampStick = (x: number, y: number): Vec => {
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
};

export const applyInput = (
  state: SpinnerState,
  seat: Seat,
  action: SpinnerAction,
): SpinnerState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`29-spinner-bowl: ${seat} sent an input the rules refuse`);
  }
  const stick = action.type === "release" ? REST : clampStick(action.x, action.y);
  return { ...state, spinners: { ...state.spinners, [seat]: { ...state.spinners[seat], stick } } };
};

const fell = (s: Spinner, radius: number): boolean => fromCentre(s) > radius;

/** The time guard: past it the spinner nearer the rim falls; equally near is a drawn replay. */
const guardFall = (spinners: PerSeat<Spinner>): PerSeat<boolean> => {
  const [a, b] = [fromCentre(spinners.p1), fromCentre(spinners.p2)];
  return { p1: a >= b, p2: b >= a };
};

const resultOf = (fallen: PerSeat<boolean>): Seat | "draw" | null => {
  if (fallen.p1 && fallen.p2) return "draw";
  if (fallen.p1) return "p2";
  return fallen.p2 ? "p1" : null;
};

export const stepSpinners = (state: SpinnerState): SpinnerState => {
  if (state.winner !== null) return { ...state, tick: state.tick + 1, events: [] };
  const tick = state.tick + 1;
  const radius = radiusAt(tick);
  const moved = {
    p1: steerStep(state.spinners.p1, turn("p1", state.spinners.p1.stick)),
    p2: steerStep(state.spinners.p2, turn("p2", state.spinners.p2.stick)),
  };
  const hit = bump(moved.p1, moved.p2);
  const spinners = { p1: hit.a, p2: hit.b };
  const events: SpinnerEvent[] = hit.hit ? ["bump"] : [];
  let fallen = { p1: fell(spinners.p1, radius), p2: fell(spinners.p2, radius) };
  if (!fallen.p1 && !fallen.p2 && tick >= GUARD_TICKS) fallen = guardFall(spinners);
  const winner = resultOf(fallen);
  if (winner !== null) events.push("fall");
  return { tick, spinners, radius, fallen, winner, events };
};

export const outcomeOf = (state: SpinnerState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** Distance to the rim for each seat (0 once fallen): the standing shown during the round. */
export const scoreOf = (state: SpinnerState): PerSeat<number> => ({
  p1: Math.max(0, state.radius - fromCentre(state.spinners.p1)),
  p2: Math.max(0, state.radius - fromCentre(state.spinners.p2)),
});

const bodyIn = (seat: Seat, s: Spinner) => {
  const at = turn(seat, s);
  const speed = turn(seat, { x: s.vx, y: s.vy });
  return { x: at.x, y: at.y, vx: speed.x, vy: speed.y };
};

/** Both spinners are public; the seat sees them in its own frame (own at the bottom). */
export const viewOf = (state: SpinnerState, seat: Seat): SpinnerView => ({
  you: seat,
  tick: state.tick,
  radius: state.radius,
  own: { ...bodyIn(seat, state.spinners[seat]), stick: state.spinners[seat].stick },
  rival: bodyIn(seat, state.spinners[otherSeat(seat)]),
  winner: state.winner,
  events: state.events,
});
