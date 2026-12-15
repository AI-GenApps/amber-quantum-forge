import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import { fillCoins } from "./coins";
import { COP_START, ROBBER_START } from "./constants";
import type { ChaseState, LegRecord, Mover, Vec } from "./types";

const at = (p: Vec): Mover => ({ x: p.x, y: p.y, vx: 0, vy: 0 });

/** The cop starts facing the middle of the room. */
export const COP_FACING = Math.atan2(80 - COP_START.y, 50 - COP_START.x);

/** The fields that start a leg: actors in their corners, a full floor of coins read from the sequence start. */
export const legStart = (
  sequence: readonly Vec[],
  robberSeat: Seat,
  leg: 1 | 2,
): Pick<
  ChaseState,
  | "phase"
  | "leg"
  | "legTick"
  | "swapLeft"
  | "robberSeat"
  | "robber"
  | "cop"
  | "aim"
  | "coins"
  | "respawn"
  | "cursor"
  | "legCoins"
> => {
  const robber = at(ROBBER_START);
  const cop = at(COP_START);
  const filled = fillCoins(sequence, 0, [], [robber, cop], 0);
  return {
    phase: "run",
    leg,
    legTick: 0,
    swapLeft: 0,
    robberSeat,
    robber,
    cop,
    aim: COP_FACING,
    coins: filled.coins,
    respawn: [],
    cursor: filled.cursor,
    legCoins: 0,
  };
};

/** Coins are banked by the robber, or by the cop when it caught them. */
export const bank = (
  totals: PerSeat<number>,
  robberSeat: Seat,
  coins: number,
  caught: boolean,
): PerSeat<number> => {
  const to = caught ? otherSeat(robberSeat) : robberSeat;
  return { ...totals, [to]: totals[to] + coins };
};

export const record = (state: ChaseState, caught: boolean): LegRecord => ({
  robber: state.robberSeat,
  coins: state.legCoins,
  caught,
});

export const winnerOf = (totals: PerSeat<number>): Seat | "draw" =>
  totals.p1 === totals.p2 ? "draw" : totals.p1 > totals.p2 ? "p1" : "p2";
