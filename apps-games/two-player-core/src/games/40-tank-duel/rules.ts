import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { FIRE_DEFLECTION, HEIGHT, HIT_POINTS, START_X, START_Y } from "./constants";
import { shellFromWorld, tankFromWorld, toWorld, vectorToWorld } from "./frame";
import { stepState } from "./sim";
import type { Tank, TankAction, TankSeatView, TankState } from "./types";

export { stepState };

const startTank = (seat: Seat): Tank => {
  const home = toWorld(seat, { x: START_X, y: HEIGHT - START_Y });
  const facing = seat === "p1" ? -Math.PI / 2 : Math.PI / 2;
  return {
    ...home,
    vx: 0,
    vy: 0,
    hp: HIT_POINTS,
    hull: facing,
    turret: facing,
    reload: 0,
    immune: 0,
    mx: 0,
    my: 0,
    aimAngle: facing,
    firing: false,
  };
};

/** A fresh round. `options.oneStick: true` selects the one-stick fallback (fewer than 4 touch points). */
export const createState = ({ options }: InitContext): TankState => ({
  tick: 0,
  oneStick: options.oneStick === true,
  tanks: { p1: startTank("p1"), p2: startTank("p2") },
  shells: [],
  over: null,
  events: [],
});

export const isLegal = (state: TankState, seat: Seat, action: TankAction): boolean => {
  if (state.over !== null || (seat !== "p1" && seat !== "p2")) return false;
  switch (action?.type) {
    case "move":
      return Number.isFinite(action.x) && Number.isFinite(action.y);
    case "aim":
      return !state.oneStick && Number.isFinite(action.x) && Number.isFinite(action.y);
    case "release":
      return action.stick === "move" || (action.stick === "aim" && !state.oneStick);
    default:
      return false;
  }
};

/** The stick, each axis clamped to -1..1 and the length to 1. */
export const clampStick = (x: number, y: number): { x: number; y: number } => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  return length > 1 ? { x: cx / length, y: cy / length } : { x: cx, y: cy };
};

/** Sticks arrive in the seat's own frame and are turned into the world here. */
export const applyInput = (state: TankState, seat: Seat, action: TankAction): TankState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`40-tank-duel: ${seat} sent an input the rules refuse`);
  }
  const tank = state.tanks[seat];
  let next: Tank;
  if (action.type === "release") {
    next = action.stick === "move" ? { ...tank, mx: 0, my: 0 } : { ...tank, firing: false };
  } else {
    const stick = clampStick(action.x, action.y);
    const world = vectorToWorld(seat, stick);
    if (action.type === "move") {
      next = { ...tank, mx: world.x, my: world.y };
    } else {
      const deflection = Math.hypot(stick.x, stick.y);
      next =
        deflection === 0
          ? { ...tank, firing: false }
          : {
              ...tank,
              aimAngle: Math.atan2(world.y, world.x),
              firing: deflection > FIRE_DEFLECTION,
            };
    }
  }
  return { ...state, tanks: { ...state.tanks, [seat]: next } };
};

export const outcome = (state: TankState): RoundOutcome | null =>
  state.over === null ? null : { winner: state.over };

export const view = (state: TankState, seat: Seat): TankSeatView => ({
  you: seat,
  tick: state.tick,
  oneStick: state.oneStick,
  own: tankFromWorld(seat, state.tanks[seat]),
  rival: tankFromWorld(seat, state.tanks[otherSeat(seat)]),
  shells: state.shells.map((shell) => shellFromWorld(seat, shell)),
  ended: state.over !== null,
  events: state.events,
});
