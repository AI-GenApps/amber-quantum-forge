import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { gomokuBot } from "./bot";
import { core } from "./index";
import { SIZE } from "./rules";
import type { GomokuState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const at = (x: number, y: number) => y * SIZE + x;

export const fresh = (firstSeat: Seat = "p1", seed = 1): GomokuState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A position with these stones, `p1` to move unless told otherwise. */
export function position(
  p1: readonly number[],
  p2: readonly number[],
  turn: Seat = "p1",
): GomokuState {
  const cells = fresh().cells;
  for (const cell of p1) cells[cell] = 1;
  for (const cell of p2) cells[cell] = 2;
  return { ...fresh(turn), cells, moves: p1.length + p2.length };
}

export const play = (cells: readonly number[], from = fresh()): GomokuState =>
  cells.reduce(
    (state, cell) => core.apply(state, state.turn as Seat, { cell }, { rng: createRng(0) }),
    from,
  );

export const pick = (state: GomokuState, level: BotLevel, seed = 1) =>
  gomokuBot.pick(core.view(state, state.turn as Seat), createRng(seed), level).cell as number;
