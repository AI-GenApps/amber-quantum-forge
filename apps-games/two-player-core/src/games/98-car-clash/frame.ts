import type { Seat } from "../../match/seats";
import { ARENA_LENGTH } from "./constants";
import { headOf } from "./geometry";
import type { Car, CarView, Plank } from "./types";

/** Seat 2 sees the arena mirrored left to right; the same call maps either way. */
export const carFromWorld = (seat: Seat, car: Car): Car =>
  seat === "p1"
    ? car
    : {
        ...car,
        x: ARENA_LENGTH - car.x,
        a: 0 - car.a,
        vx: 0 - car.vx,
        w: 0 - car.w,
        facing: car.facing === 1 ? -1 : 1,
      };

export const carToWorld = (
  ...args: Parameters<typeof carFromWorld>
): ReturnType<typeof carFromWorld> => carFromWorld(...args);

export const plankFromWorld = (seat: Seat, plank: Plank): Plank =>
  seat === "p1" ? plank : { angle: 0 - plank.angle, spin: 0 - plank.spin };

export const carView = (seat: Seat, car: Car): CarView => {
  const own = carFromWorld(seat, car);
  return { ...own, head: headOf(own) };
};
