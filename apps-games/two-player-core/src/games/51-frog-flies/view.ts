import { otherSeat, type Seat } from "../../match/seats";
import { MEADOW_H, MEADOW_W } from "./constants";
import { canShoot, tipOf } from "./frogs";
import type { FlyView, Frog, FrogFliesView, FrogState, FrogView, Point } from "./types";

/** A point turned half a turn (the meadow as the top seat sees it). */
const turn = (p: Point): Point => ({ x: MEADOW_W - p.x, y: MEADOW_H - p.y });

const frogView = (seat: Seat, viewer: Seat, frog: Frog): FrogView => {
  const own = seat === viewer;
  const tip = tipOf(seat, frog);
  const flip = viewer === "p2";
  return {
    x: flip ? MEADOW_W - frog.x : frog.x,
    targetX: flip ? MEADOW_W - frog.targetX : frog.targetX,
    phase: frog.tongue.phase,
    len: frog.tongue.len,
    hold: frog.tongue.hold,
    tip: flip ? turn(tip) : tip,
    cooldown: frog.cooldown,
    stun: frog.stun,
    ready: own && canShoot(frog),
  };
};

const flyView = (state: FrogState, viewer: Seat): FlyView => {
  const { fly } = state;
  const flip = viewer === "p2";
  const at = flip ? turn(fly) : { x: fly.x, y: fly.y };
  return {
    ...at,
    vx: flip ? 0 - fly.vx : fly.vx,
    vy: flip ? 0 - fly.vy : fly.vy,
    present: fly.respawn === 0,
    respawn: fly.respawn,
  };
};

export const viewOf = (state: FrogState, seat: Seat): FrogFliesView => {
  const rival = otherSeat(seat);
  return {
    you: seat,
    tick: state.tick,
    me: frogView(seat, seat, state.frogs[seat]),
    rival: frogView(rival, seat, state.frogs[rival]),
    fly: flyView(state, seat),
    points: { you: state.points[seat], rival: state.points[rival] },
    result: state.result,
  };
};
