import type { Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { CHARGE_TICKS, DUD_TICKS, GUARD_TICKS, POINTS_GOAL } from "./constants";
import { powerFor, rangeFor } from "./soldiers";
import type { CastleState, CastleView } from "./types";

/** What one seat sees: its own army and cannon, the points, and only the rival's reload (never its charge). */
export const view = (state: CastleState, seat: Seat): CastleView => {
  const cannon = state.cannons[seat];
  const power = cannon.held ? powerFor(cannon.charge, CHARGE_TICKS, DUD_TICKS) : 0;
  return {
    you: seat,
    tick: state.tick,
    points: state.points,
    goal: POINTS_GOAL,
    incoming: state.lanes[seat],
    cannon: {
      held: cannon.held,
      charge: cannon.charge,
      power,
      range: rangeFor(power),
      reload: cannon.reload,
      ball: cannon.ball,
      shots: cannon.shots,
      lastLanding: cannon.lastLanding,
    },
    rivalReload: state.cannons[otherSeat(seat)].reload,
    timeLeft: Math.max(0, GUARD_TICKS - state.tick),
    suddenDeath: state.suddenDeath,
    winner: state.winner,
  };
};
