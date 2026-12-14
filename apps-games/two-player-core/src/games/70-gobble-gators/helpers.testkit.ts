import type { Seat } from "../../match/seats";
import { type Ball, CENTRE_Y, core, type GatorAction, type GatorState, TABLE_WIDTH } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): GatorState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const context = { rng: createRng(0) };

/** A ball at rest in `half`: 120 units from the centre line, `offset` units across. */
export const ball = (
  id: number,
  colour: Seat,
  half: Seat,
  offset = 0,
  extra: Partial<Ball> = {},
): Ball => ({
  id,
  colour,
  x: TABLE_WIDTH / 2 + offset,
  y: half === "p1" ? CENTRE_Y + 120 : CENTRE_Y - 120,
  vx: 0,
  vy: 0,
  age: 0,
  claimed: null,
  ...extra,
});

/** A state with exactly these balls and no new ball for a long while. */
export const table = (balls: readonly Ball[]): GatorState => ({
  ...fresh(),
  balls,
  nextId: 100,
  spawnIn: 10_000,
});

export const tap = (state: GatorState, seat: Seat, id: number | null): GatorState =>
  core.apply(state, seat, { type: "tap", ball: id } satisfies GatorAction, context);

export const wait = (state: GatorState, steps: number, rng = createRng(2)): GatorState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};
