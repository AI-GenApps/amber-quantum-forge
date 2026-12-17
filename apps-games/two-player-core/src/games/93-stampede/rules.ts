import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { FIRST_ARRIVAL, ROUND_CAP, SAFE_HEIGHT } from "./constants";
import { extendHazards, hazardView, overlaps, passStep, telegraphStep } from "./hazards";
import { canJump, heightOf, isAirborne } from "./jump";
import type { Runner, StampedeAction, StampedeState, StampedeView } from "./types";

const fresh = (): Runner => ({ jumpAt: null, alive: true, cleared: 0 });

export const initStampede = (context: InitContext): StampedeState => {
  const seed = context.rng.int(0x7fffffff);
  const made = extendHazards([], 0, FIRST_ARRIVAL, 0, seed);
  return {
    tick: 0,
    runners: { p1: fresh(), p2: fresh() },
    hazards: made.hazards,
    nextId: made.nextId,
    nextArrive: made.nextArrive,
    seed,
    winner: null,
  };
};

export const isLegalJump = (state: StampedeState, seat: Seat, action: StampedeAction): boolean =>
  state.winner === null &&
  (seat === "p1" || seat === "p2") &&
  typeof action === "object" &&
  action !== null &&
  action.type === "jump" &&
  canJump(state.runners[seat], state.tick);

export const applyJump = (
  state: StampedeState,
  seat: Seat,
  action: StampedeAction,
): StampedeState => {
  if (!isLegalJump(state, seat, action)) throw new Error(`stampede: ${seat} cannot jump now`);
  return {
    ...state,
    runners: { ...state.runners, [seat]: { ...state.runners[seat], jumpAt: state.tick } },
  };
};

const struck = (state: StampedeState, runner: Runner, tick: number): boolean =>
  runner.alive &&
  heightOf(runner, tick) < SAFE_HEIGHT &&
  state.hazards.some((hazard) => overlaps(hazard, tick));

/** Counts the hazards that have just passed a runner that is still standing. */
const credit = (state: StampedeState, runner: Runner, tick: number): Runner => {
  if (!runner.alive) return runner;
  const passed = state.hazards.filter((hazard) => passStep(hazard) === tick).length;
  return passed === 0 ? runner : { ...runner, cleared: runner.cleared + passed };
};

const decide = (runners: PerSeat<Runner>, tick: number): Seat | "draw" | null => {
  const { p1, p2 } = runners;
  if (!p1.alive && !p2.alive) return "draw";
  if (!p1.alive) return "p2";
  if (!p2.alive) return "p1";
  return tick >= ROUND_CAP ? "draw" : null;
};

/** One fixed step: hits are decided against the runners' heights, then hazards are made and dropped. */
export const stepStampede = (state: StampedeState): StampedeState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const next = (seat: Seat): Runner => {
    const runner = state.runners[seat];
    return struck(state, runner, tick) ? { ...runner, alive: false } : credit(state, runner, tick);
  };
  const runners = { p1: next("p1"), p2: next("p2") };
  const extended = extendHazards(
    state.hazards.filter((hazard) => passStep(hazard) > tick),
    state.nextId,
    state.nextArrive,
    tick,
    state.seed,
  );
  return { ...state, ...extended, tick, runners, winner: decide(runners, tick) };
};

export const outcomeOf = (state: StampedeState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: StampedeState, seat: Seat): StampedeView => {
  const runner = (r: Runner) => ({
    alive: r.alive,
    height: heightOf(r, state.tick),
    airborne: isAirborne(r, state.tick),
    canJump: canJump(r, state.tick),
    cleared: r.cleared,
  });
  return {
    you: seat,
    tick: state.tick,
    runners: { p1: runner(state.runners.p1), p2: runner(state.runners.p2) },
    hazards: state.hazards
      .filter((hazard) => telegraphStep(hazard) <= state.tick)
      .map((hazard) => hazardView(hazard, state.tick)),
    winner: state.winner,
  };
};
