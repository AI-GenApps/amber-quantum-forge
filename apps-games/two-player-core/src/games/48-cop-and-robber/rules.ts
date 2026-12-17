import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { buildSequence } from "./coins";
import { CONE_HALF, CONE_LEN, LEG_TICKS, PLANTS } from "./constants";
import { legStart } from "./legs";
import { foldAngle, turnPoint } from "./motion";
import type { ChaseAction, ChaseState, ChaseView, Mover, Vec } from "./types";

const ZERO: Vec = { x: 0, y: 0 };

export const initChase = (rng: Rng, firstSeat: Seat): ChaseState => {
  const sequence = buildSequence(rng);
  return {
    tick: 0,
    ...legStart(sequence, firstSeat, 1),
    sticks: { p1: ZERO, p2: ZERO },
    sequence,
    totals: { p1: 0, p2: 0 },
    legs: [],
    result: null,
  };
};

/** A seat's stick (x right, y up on its own screen) as a world vector: seat 2 sits half a turn round. */
export const stickToWorld = (seat: Seat, x: number, y: number): Vec => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: cx * scale, y: -cy * scale } : { x: -cx * scale, y: cy * scale };
};

const stickFromWorld = (seat: Seat, stick: Vec): Vec =>
  seat === "p1" ? { x: stick.x, y: -stick.y } : { x: -stick.x, y: stick.y };

const isAction = (action: unknown): action is ChaseAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "release") return true;
  const { x, y } = action as { x?: unknown; y?: unknown };
  return type === "steer" && Number.isFinite(x) && Number.isFinite(y);
};

/** A steer or release is legal until the match is decided, for the seat that sends it. */
export const isLegalInput = (state: ChaseState, seat: Seat, action: ChaseAction): boolean =>
  isAction(action) &&
  (seat === "p1" || seat === "p2") &&
  state.result === null &&
  (action.seat === undefined || action.seat === seat);

export const applyInput = (state: ChaseState, seat: Seat, action: ChaseAction): ChaseState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(
      `cop and robber: ${seat} cannot send ${String((action as ChaseAction)?.type)} now`,
    );
  }
  const stick = action.type === "release" ? ZERO : stickToWorld(seat, action.x, action.y);
  return { ...state, sticks: { ...state.sticks, [seat]: stick } };
};

export const outcomeOf = (state: ChaseState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

/** Coins per seat: banked, plus the coins the robber holds in the running leg. */
export const scoreOf = (state: ChaseState): PerSeat<number> => {
  if (state.phase !== "run") return state.totals;
  const { robberSeat } = state;
  return { ...state.totals, [robberSeat]: state.totals[robberSeat] + state.legCoins };
};

const own = (seat: Seat, p: Vec): Vec => (seat === "p1" ? p : turnPoint(p));

const ownMover = (seat: Seat, m: Mover): Mover =>
  seat === "p1" ? m : { ...turnPoint(m), vx: 0 - m.vx, vy: 0 - m.vy };

export const viewOf = (state: ChaseState, seat: Seat): ChaseView => {
  const rival = otherSeat(seat);
  const robber = state.robberSeat === seat;
  const score = scoreOf(state);
  const apex = own(seat, state.cop);
  return {
    you: seat,
    tick: state.tick,
    role: robber ? "robber" : "cop",
    phase: state.phase,
    leg: state.leg,
    legTicksLeft: state.phase === "run" ? LEG_TICKS - state.legTick : 0,
    swapLeft: state.swapLeft,
    me: ownMover(seat, robber ? state.robber : state.cop),
    rival: ownMover(seat, robber ? state.cop : state.robber),
    coins: state.coins.map((c) => own(seat, c)),
    plants: PLANTS.map((p) => own(seat, p)),
    cone: {
      x: apex.x,
      y: apex.y,
      aim: seat === "p1" ? state.aim : foldAngle(state.aim + Math.PI),
      half: CONE_HALF,
      length: CONE_LEN,
    },
    totals: { you: score[seat], rival: score[rival] },
    legCoins: state.legCoins,
    stick: stickFromWorld(seat, state.sticks[seat]),
    result: state.result,
  };
};
