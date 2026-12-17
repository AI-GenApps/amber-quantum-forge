import type { Point } from "../../input/geometry";
import { clamp } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import { PUCKS_PER_SEAT, PULL_MAX, PULL_MIN } from "./constants";
import { turnPoint, turnVector } from "./frame";
import { acrossCount, isAcross } from "./rules";
import type { HeldView, SlingState, SlingView } from "./types";

/** The share of the launch path the aim line shows. */
const LINE_SHARE = 0.25;
/** Full-power travel (units) the aim line is a share of: speed over damping. */
const FULL_TRAVEL = 220 / 0.6;

const heldView = (state: SlingState, seat: Seat): HeldView | null => {
  const held = state.held;
  if (held === null || state.turn !== seat || state.stage !== "aim") return null;
  const puck = state.pucks[held.puck];
  if (puck === undefined) return null;
  const pull = turnVector(seat, { x: held.dx, y: held.dy });
  const length = Math.hypot(pull.x, pull.y);
  const power = clamp(length / PULL_MAX, 0, 1);
  const from = turnPoint(seat, puck);
  const reach = length === 0 ? 0 : LINE_SHARE * power * FULL_TRAVEL;
  const to: Point =
    length === 0
      ? from
      : { x: from.x - (pull.x / length) * reach, y: from.y - (pull.y / length) * reach };
  return {
    puck: held.puck,
    dx: pull.x,
    dy: pull.y,
    power,
    armed: length >= PULL_MIN,
    line: [from, to],
  };
};

export const view = (state: SlingState, seat: Seat): SlingView => {
  const across = { p1: acrossCount(state.pucks, "p1"), p2: acrossCount(state.pucks, "p2") };
  return {
    you: seat,
    turn: state.turn,
    yourTurn: state.turn === seat && state.stage !== "over",
    stage: state.stage,
    tick: state.tick,
    stageAge: state.tick - state.stageTick,
    flickNo: state.flicks.p1 + state.flicks.p2,
    flicks: state.flicks,
    pucks: state.pucks.map((puck) => {
      const velocity = turnVector(seat, { x: puck.vx, y: puck.vy });
      return {
        id: puck.id,
        own: puck.owner === seat,
        ...turnPoint(seat, puck),
        vx: velocity.x,
        vy: velocity.y,
        across: isAcross(puck),
      };
    }),
    home: { p1: PUCKS_PER_SEAT - across.p1, p2: PUCKS_PER_SEAT - across.p2 },
    across,
    held: heldView(state, seat),
    last: state.last,
    winner: state.winner,
    draw: state.draw,
  };
};
