import { otherSeat, type Seat } from "../../match/seats";
import { RACE_TICKS } from "./constants";
import { lapOf } from "./rules";
import { turnPoint } from "./track";
import type { Car, CarState, CarView, RaceView } from "./types";

/** A car in its seat's frame: seat 2 sees the track turned half a turn, heading included. */
const carView = (car: Car, flip: boolean): CarView => {
  const at = flip ? turnPoint(car) : car;
  const heading = flip ? car.heading + Math.PI : car.heading;
  return {
    ...car,
    x: at.x,
    y: at.y,
    heading: Math.atan2(Math.sin(heading), Math.cos(heading)),
    lap: lapOf(car),
  };
};

export const viewOf = (state: CarState, seat: Seat): RaceView => {
  const flip = seat === "p2";
  const rival = otherSeat(seat);
  const stick = state.sticks[seat];
  return {
    you: seat,
    tick: state.tick,
    left: Math.max(0, RACE_TICKS - state.tick),
    me: carView(state.cars[seat], flip),
    rival: carView(state.cars[rival], flip),
    place: state.cars[seat].dist >= state.cars[rival].dist ? 1 : 2,
    stick: flip ? { x: 0 - stick.x, y: stick.y } : { x: stick.x, y: 0 - stick.y },
    result: state.result,
  };
};
