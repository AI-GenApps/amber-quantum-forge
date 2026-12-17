import type { Rng } from "@web-games/kit";
import { otherSeat } from "../../match/seats";
import { AIM_TICKS, BEAT_TICKS, CUE_ID, PLACE_TICKS, ROLL_TICKS, SHOT_CAP } from "./constants";
import { launch, pullPower } from "./rules";
import { headSpotFor } from "./setup";
import { ballsLeft, foldEvents, verdictOf } from "./shot";
import { allAtRest, nearestFreeSpot, stepBalls, stopAll } from "./table";
import type { Ending, PoolState } from "./types";

const finish = (state: PoolState, winner: PoolState["winner"], ending: Ending): PoolState => ({
  ...state,
  stage: "over",
  winner,
  draw: winner === null,
  ending,
});

/** Once both seats have shot the cap, the seat with fewer balls left wins; level is a draw. */
const capCheck = (state: PoolState): PoolState | null => {
  if (state.shots.p1 < SHOT_CAP || state.shots.p2 < SHOT_CAP) return null;
  const mine = ballsLeft(state.balls, "p1");
  const theirs = ballsLeft(state.balls, "p2");
  return finish(state, mine === theirs ? null : mine < theirs ? "p1" : "p2", "cap");
};

/** Judges the settled shot: black ball, fouls, who shoots next, and the shot cap. */
const settle = (state: PoolState): PoolState => {
  const seat = state.turn;
  const rival = otherSeat(seat);
  const verdict = verdictOf(state.shot, seat);
  const rested: PoolState = { ...state, balls: stopAll(state.balls) };
  const last = { seat, foul: verdict.foul, potted: state.shot.potted, kept: verdict.keep };
  if (verdict.black !== null) {
    const won = verdict.black === "win";
    const ending: Ending = won ? "black-won" : verdict.foul === null ? "black-early" : "black-foul";
    return finish({ ...rested, last }, won ? seat : rival, ending);
  }
  const capped = capCheck({ ...rested, last });
  if (capped) return capped;
  const handBack = verdict.foul !== null;
  const spot = verdict.cue ? headSpotFor(rival) : null;
  const free = spot === null ? null : nearestFreeSpot(state.balls, spot.x, spot.y);
  return {
    ...rested,
    stage: "beat",
    stageTick: state.tick,
    turn: verdict.keep ? seat : rival,
    inHand: handBack,
    last,
    balls:
      free === null
        ? rested.balls
        : rested.balls.map((ball) =>
            ball.id === CUE_ID ? { ...ball, ...free, potted: false } : ball,
          ),
  };
};

/** A turn that ran out: a pull in place is shot, otherwise the turn is a foul. */
const timeUp = (state: PoolState): PoolState => {
  if (state.held !== null && pullPower(state.held).armed) return launch(state, state.held);
  const seat = state.turn;
  const fouled: PoolState = {
    ...state,
    held: null,
    shots: { ...state.shots, [seat]: state.shots[seat] + 1 },
    last: { seat, foul: "timeout", potted: [], kept: false },
  };
  return (
    capCheck(fouled) ?? {
      ...fouled,
      stage: "beat",
      stageTick: state.tick,
      turn: otherSeat(seat),
      inHand: true,
    }
  );
};

/** One fixed step: the clocks run, the balls roll, the beat counts out. */
export const step = (state: PoolState, rng: Rng): PoolState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  const age = next.tick - next.stageTick;
  if (next.stage === "place") {
    return age >= PLACE_TICKS
      ? { ...next, stage: "aim", stageTick: next.tick, inHand: false }
      : next;
  }
  if (next.stage === "aim") return age >= AIM_TICKS ? timeUp(next) : next;
  if (next.stage === "roll") {
    const moved = stepBalls(next.balls, rng);
    const rolling = { ...next, balls: moved.balls, shot: foldEvents(next.shot, moved.events) };
    return allAtRest(moved.balls) || age >= ROLL_TICKS ? settle(rolling) : rolling;
  }
  if (age < BEAT_TICKS) return next;
  return { ...next, stage: next.inHand ? "place" : "aim", stageTick: next.tick };
};
