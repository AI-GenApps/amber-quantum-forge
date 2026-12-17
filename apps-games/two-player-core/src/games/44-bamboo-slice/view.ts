import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { FIELD_H, FIELD_W, FLIGHT_TICKS, STAR_START } from "./constants";
import { starAt } from "./flight";
import { mirrorIndex, standing, targetsOf } from "./rules";
import type { BambooState, BambooView, ThrowRecord, ThrowView } from "./types";

/** The same spot as the other seat sees it: the field turned half a turn. */
const turned = (point: Point): Point => ({ x: FIELD_W - point.x, y: FIELD_H - point.y });

const throwView = (entry: ThrowRecord | null, seat: Seat): ThrowView | null => {
  if (entry === null) return null;
  const byYou = entry.seat === seat;
  return {
    byYou,
    lost: entry.lost,
    out: entry.out,
    heading: entry.heading,
    spin: entry.spin,
    crossX: byYou ? entry.crossX : FIELD_W - entry.crossX,
    cut: byYou ? entry.cut : entry.cut.map(mirrorIndex),
    path: byYou ? entry.path : entry.path.map(turned),
  };
};

const starFor = (state: BambooState, seat: Seat): Point => {
  const flight = state.flight;
  if (flight === null || state.stage !== "flight") return STAR_START;
  const s = Math.min(1, (state.tick - state.stageTick) / FLIGHT_TICKS);
  const at = starAt(flight.heading, flight.spin, s);
  return flight.seat === seat ? at : turned(at);
};

export const view = (state: BambooState, seat: Seat): BambooView => ({
  you: seat,
  turn: state.turn,
  yourTurn: state.turn === seat && state.stage !== "over",
  stage: state.stage,
  tick: state.tick,
  stageAge: state.tick - state.stageTick,
  throwNo: state.throws.p1 + state.throws.p2,
  throws: state.throws,
  replays: state.replays,
  own: state.canes[seat],
  targets: targetsOf(state, seat),
  left: { p1: standing(state.canes.p1), p2: standing(state.canes.p2) },
  star: starFor(state, seat),
  flightProgress:
    state.stage === "flight" ? Math.min(1, (state.tick - state.stageTick) / FLIGHT_TICKS) : null,
  last: throwView(state.last, seat),
  lastOwn: throwView(state.lastBy[seat], seat),
  winner: state.winner,
  draw: state.draw,
});
