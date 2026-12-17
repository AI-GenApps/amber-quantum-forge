import type { Point } from "../../input/geometry";
import { readWind, windForSeatFrame } from "../../kits/aim/wind";
import type { Seat } from "../../match/seats";
import { WIND_CONFIG } from "./constants";
import { OWN_CANNON, RIVAL_CANNON } from "./flight";
import { markerOf } from "./rules";
import { mirrorPoint, ridgeForSeat, xForSeat } from "./terrain";
import type { CannonState, CannonView, ShotRecord, ShotView } from "./types";

const pointFor = (point: Point, from: Seat, to: Seat): Point =>
  from === to ? point : mirrorPoint(point);

const shotView = (shot: ShotRecord | null, seat: Seat): ShotView | null =>
  shot === null
    ? null
    : {
        byYou: shot.seat === seat,
        end: shot.end,
        landing: pointFor(shot.landing, shot.seat, seat),
        angle: shot.angle,
        power: shot.power,
        path: shot.path.map((p) => pointFor(p, shot.seat, seat)),
      };

export const view = (state: CannonState, seat: Seat): CannonView => {
  const wind = windForSeatFrame(state.wind, seat).accel;
  const flight = state.flight;
  return {
    you: seat,
    turn: state.turn,
    yourTurn: state.turn === seat && state.stage !== "over",
    stage: state.stage,
    tick: state.tick,
    stageAge: state.tick - state.stageTick,
    shotNo: state.shots.p1 + state.shots.p2,
    shots: state.shots,
    ridge: ridgeForSeat(state.ridge, seat),
    wind,
    windReading: readWind({ accel: wind }, WIND_CONFIG.maxStrength),
    own: OWN_CANNON,
    rival: RIVAL_CANNON,
    marker: markerOf(state),
    angle: state.angle,
    power: state.power,
    shell: flight === null ? null : pointFor(flight.shell.pos, flight.seat, seat),
    trail: flight === null ? [] : flight.trail.map((p) => pointFor(p, flight.seat, seat)),
    craters: state.craters.map((x) => xForSeat(x, seat)),
    last: shotView(state.last, seat),
    lastOwn: shotView(state.lastBy[seat], seat),
    winner: state.winner,
    draw: state.draw,
  };
};
