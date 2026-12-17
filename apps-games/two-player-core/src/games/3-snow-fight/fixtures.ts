import type { AimInput } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import type { Summary } from "./flight";
import { aimToPull, simulateThrow } from "./flight";
import { core as snowFightCore } from "./index";
import { initialState } from "./rules";
import type { Frame, SnowState } from "./types";

/**
 * Test fixtures: a round state to start from. Lives next to the tests; the runtime core does not
 * import it. The kit is loaded dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number) => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): SnowState =>
  initialState({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

/** Runs `n` fixed steps. */
export const run = (state: SnowState, n: number): SnowState => {
  let next = state;
  for (let i = 0; i < n; i += 1)
    next = snowFightCore.step?.(next, { rng: makeRng(1) }) as SnowState;
  return next;
};

/** Steps until the state leaves `stage` (or `limit` steps pass). */
export const runPast = (state: SnowState, stage: SnowState["stage"], limit = 2000): SnowState => {
  let next = state;
  for (let i = 0; i < limit && next.stage === stage; i += 1) next = run(next, 1);
  return next;
};

/** Throws a pull for `seat` through the real inputs and runs until the flight is over. */
export const throwAim = (state: SnowState, seat: Seat, aim: AimInput): SnowState => {
  const pull = aimToPull(aim);
  let next = snowFightCore.apply(
    state,
    seat,
    { type: "aim", dx: pull.dx, dy: pull.dy },
    { rng: makeRng(1) },
  );
  next = snowFightCore.apply(next, seat, { type: "release" }, { rng: makeRng(1) });
  return runPast(next, "flight");
};

export interface Found {
  readonly aim: AimInput;
  readonly summary: Summary;
}

/** The first aim on a fine grid whose flight satisfies `want`, for building a state with a known result. */
export const findAim = (
  frame: Frame,
  want: (summary: Summary, aim: AimInput) => boolean,
): Found => {
  for (let power = 1; power >= 0.2; power -= 0.01) {
    for (let deg = 10; deg <= 80; deg += 0.5) {
      const aim = { angle: (deg * Math.PI) / 180, power };
      const summary = simulateThrow(frame, aim, false);
      if (want(summary, aim)) return { aim, summary };
    }
  }
  throw new Error("findAim: no aim satisfies the condition");
};
