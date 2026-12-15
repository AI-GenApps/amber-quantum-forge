import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { TARGETS, TIME_LIMIT } from "./constants";
import { guardOf, tailOf } from "./flight";
import { fractionOfHand, turnPoint, turnVector } from "./geometry";
import { handY } from "./rules";
import type { BladeSeatView, BladeState, BladeTossView, BladeView } from "./types";

const bladeView = (state: BladeState, owner: Seat, seat: Seat): BladeView => {
  const blade = state.blades[owner];
  const inHand = blade.mode === "hand";
  const hand = { x: state.hands[owner].x, y: handY(owner) };
  const tip: Point = inHand ? hand : blade;
  const tail: Point = inHand ? hand : tailOf(blade);
  const velocity = turnVector(seat, { x: blade.vx, y: blade.vy });
  return {
    mode: blade.mode,
    tip: turnPoint(seat, tip),
    tail: turnPoint(seat, tail),
    vx: velocity.x,
    vy: velocity.y,
    timer: blade.timer,
  };
};

const seatView = (state: BladeState, owner: Seat, seat: Seat): BladeSeatView => {
  const guard = guardOf(state, owner);
  const a = guard === null ? null : turnPoint(seat, guard[0]);
  const b = guard === null ? null : turnPoint(seat, guard[1]);
  return {
    hand: turnPoint(seat, { x: state.hands[owner].x, y: handY(owner) }),
    want: fractionOfHand(seat, state.hands[owner].want),
    blade: bladeView(state, owner, seat),
    guard:
      a === null || b === null ? null : { x1: Math.min(a.x, b.x), x2: Math.max(a.x, b.x), y: a.y },
    targets: TARGETS[owner].map((p) => turnPoint(seat, p)),
  };
};

export const view = (state: BladeState, seat: Seat): BladeTossView => ({
  you: seat,
  tick: state.tick,
  left: Math.max(0, TIME_LIMIT - state.tick),
  points: state.points,
  throws: state.throws,
  me: seatView(state, seat, seat),
  rival: seatView(state, otherSeat(seat), seat),
  ready: state.blades[seat].mode === "hand" && state.winner === null && !state.draw,
  winner: state.winner,
  draw: state.draw,
});
