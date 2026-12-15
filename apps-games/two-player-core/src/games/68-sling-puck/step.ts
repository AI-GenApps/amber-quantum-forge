import type { Rng } from "@web-games/kit";
import { otherSeat } from "../../match/seats";
import { AIM_TICKS, BEAT_TICKS, FLICK_CAP, SLIDE_TICKS } from "./constants";
import { allAtRest, stepPucks, stopAll } from "./rink";
import { acrossCount, launch } from "./rules";
import type { SlingState } from "./types";

/** After a flick settles: a full set across wins (last flick first), the cap counts pucks across. */
const judge = (state: SlingState): SlingState | null => {
  const a1 = acrossCount(state.pucks, "p1");
  const a2 = acrossCount(state.pucks, "p2");
  const full = (n: number): boolean => n === state.pucks.length / 2;
  if (full(a1) || full(a2)) {
    const winner = full(a1) && full(a2) ? state.turn : full(a1) ? "p1" : "p2";
    return { ...state, stage: "over", winner };
  }
  if (state.flicks.p1 >= FLICK_CAP && state.flicks.p2 >= FLICK_CAP) {
    if (a1 === a2) return { ...state, stage: "over", draw: true };
    return { ...state, stage: "over", winner: a1 > a2 ? "p1" : "p2" };
  }
  return null;
};

/** The flick is over: read the positions, decide the round or start the result beat. */
const settle = (state: SlingState): SlingState => {
  const stopped = { ...state, pucks: stopAll(state.pucks) };
  return judge(stopped) ?? { ...stopped, stage: "beat", stageTick: state.tick };
};

/** The 8 s ran out: a pull in place is launched, otherwise the turn is skipped and counts. */
const timeUp = (state: SlingState): SlingState => {
  const launched = launch(state, state.held);
  if (launched.stage === "slide") return launched;
  const seat = state.turn;
  return settle({
    ...state,
    held: null,
    flicks: { ...state.flicks, [seat]: state.flicks[seat] + 1 },
    last: { seat, puck: null, power: 0, skipped: true },
  });
};

/** One fixed step: the clock runs, pucks slide, the beat counts out. */
export const step = (state: SlingState, rng: Rng): SlingState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  const age = next.tick - next.stageTick;
  if (next.stage === "aim") return age >= AIM_TICKS ? timeUp(next) : next;
  if (next.stage === "slide") {
    const pucks = stepPucks(next.pucks, rng);
    const moved = { ...next, pucks };
    return allAtRest(pucks) || age >= SLIDE_TICKS ? settle(moved) : moved;
  }
  return age >= BEAT_TICKS
    ? { ...next, stage: "aim", stageTick: next.tick, turn: otherSeat(next.turn) }
    : next;
};
