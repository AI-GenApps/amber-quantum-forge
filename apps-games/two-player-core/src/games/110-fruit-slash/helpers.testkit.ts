import type { Seat } from "../../match/seats";
import { core, type SlashState } from "./index";
import type { Icon } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): SlashState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const wait = (state: SlashState, steps: number, seed = 5): SlashState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const slash = (state: SlashState, seat: Seat): SlashState =>
  core.apply(state, seat, { type: "slash" }, { rng: createRng(0) });

export const FRUIT: Icon = { kind: "fruit", name: "lemon" };
export const DECOY: Icon = { kind: "decoy", name: "rock" };

/** A state with `icon` showing, `age` steps in. */
export const showing = (icon: Icon, age = 5): SlashState => ({
  ...fresh(),
  phase: "icon",
  icon,
  age,
  shown: 1,
  tick: 100,
});

/** Steps until the next icon shows (the secret gap length minus what has passed). */
export const toIcon = (state: SlashState): SlashState => {
  let next = state;
  for (let i = 0; i < 400 && next.phase !== "icon"; i += 1) next = wait(next, 1, i + 1);
  return next;
};
