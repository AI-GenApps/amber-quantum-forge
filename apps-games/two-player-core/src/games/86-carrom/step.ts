import type { Rng } from "@web-games/kit";
import { otherSeat } from "../../match/seats";
import { AIM_TICKS, BEAT_TICKS, ROLL_TICKS, SLIDE_TICKS } from "./constants";
import { beginTurn, timeUp } from "./rules";
import { finishStrike, nextSeat } from "./strike";
import { rollStep } from "./table";
import type { CarromState } from "./types";

/** One step of rolling: the pieces move, pockets take what reaches them; at rest the strike is judged. */
const roll = (state: CarromState, rng: Rng): CarromState => {
  const rolled = rollStep(state.pieces, state.striker, rng);
  const moved: CarromState = {
    ...state,
    pieces: rolled.pieces,
    striker: rolled.striker,
    potted: [...state.potted, ...rolled.potted],
    strikerDown: state.strikerDown || rolled.strikerDown,
  };
  const age = moved.tick - moved.stageTick;
  return rolled.moving && age < ROLL_TICKS ? moved : finishStrike(moved);
};

/** After the beat the next seat sets up. `last.keeps` says whether the same seat goes again. */
const afterBeat = (state: CarromState): CarromState => {
  const last = state.last;
  const keeps = last?.keeps ?? false;
  const seat = nextSeat(state, state.turn, keeps) ?? otherSeat(state.turn);
  return beginTurn(state, seat);
};

/** One fixed step: the clock runs, the slide and aim timers count, pieces roll, the beat counts out. */
export const step = (state: CarromState, rng: Rng): CarromState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  const age = next.tick - next.stageTick;
  switch (next.stage) {
    case "slide":
      return age >= SLIDE_TICKS ? { ...next, stage: "aim", stageTick: next.tick } : next;
    case "aim":
      return age >= AIM_TICKS ? timeUp(next) : next;
    case "roll":
      return roll(next, rng);
    default:
      return age >= BEAT_TICKS ? afterBeat(next) : next;
  }
};
