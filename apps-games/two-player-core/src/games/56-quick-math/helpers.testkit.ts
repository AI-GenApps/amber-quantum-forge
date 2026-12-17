import type { Seat } from "../../match/seats";
import { core, type MathAction, type MathState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): MathState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const answer = (state: MathState, seat: Seat, action: MathAction): MathState =>
  core.apply(state, seat, action, { rng: createRng(0) });

export const wait = (state: MathState, steps: number, seed = 5): MathState => {
  const rng = createRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const right = (state: MathState): MathAction => ({ answer: state.question.correct });
export const wrong = (state: MathState): MathAction => ({
  answer: (state.question.correct + 1) % 3,
});

/** `seat` answers the open question correctly, then the result runs out and the next question opens. */
export const score = (state: MathState, seat: Seat, seed = 5): MathState =>
  wait(answer(state, seat, right(state)), 48, seed);
