import { otherSeat, type Seat } from "../../match/seats";
import { ARENA_H, ARENA_W, MITES, ROUND_TICKS } from "./constants";
import type { Beetle, BeetleState, BeetleView, Mover, Vec } from "./types";

/** A mover turned half a turn (the arena as the top seat sees it). */
const turn = <T extends Mover>(m: T): T => ({
  ...m,
  x: ARENA_W - m.x,
  y: ARENA_H - m.y,
  vx: 0 - m.vx,
  vy: 0 - m.vy,
});

const turnedMites: readonly Vec[] = MITES.map((m) => ({ x: ARENA_W - m.x, y: ARENA_H - m.y }));
const plainMites: readonly Vec[] = MITES.map((m) => ({ x: m.x, y: m.y }));

export const viewOf = (state: BeetleState, seat: Seat): BeetleView => {
  const flip = seat === "p2";
  const own = (b: Beetle): Beetle => (flip ? turn(b) : b);
  const stick = state.sticks[seat];
  return {
    you: seat,
    tick: state.tick,
    left: Math.max(0, ROUND_TICKS - state.tick),
    me: own(state.beetles[seat]),
    rival: own(state.beetles[otherSeat(seat)]),
    ball: flip ? turn(state.ball) : state.ball,
    mites: flip ? turnedMites : plainMites,
    stick: flip ? { x: 0 - stick.x, y: stick.y } : { x: stick.x, y: 0 - stick.y },
    result: state.result,
  };
};
