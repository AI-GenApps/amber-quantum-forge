import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { dominoesBot } from "./bot";
import { core } from "./index";
import { extend } from "./rules";
import { TILES } from "./tiles";
import type { DominoesState, Link } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const id = (a: number, b: number): number =>
  TILES.findIndex(([x, y]) => x === Math.min(a, b) && y === Math.max(a, b));

export const fresh = (firstSeat: Seat = "p1", seed = 1, mode: "friend" | "bot" = "friend") =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat,
    mode,
    level: mode === "bot" ? 2 : null,
  });

/** A chain built by laying tiles on the right, then on the left. */
export const chainOf = (right: number[], left: number[] = []): Link[] => {
  let chain: Link[] = [];
  for (const tile of right) chain = extend(chain, tile, "right");
  for (const tile of left) chain = extend(chain, tile, "left");
  return chain;
};

/** A hand-built deal: every tile not named here goes to `stock` only when `stock` asks for it. */
export const table = (patch: Partial<DominoesState>): DominoesState => ({
  ...fresh(),
  stock: [],
  ...patch,
});

export const allTiles = (state: DominoesState): number[] =>
  [...state.hands.p1, ...state.hands.p2, ...state.stock, ...state.chain.map((l) => l.tile)].sort(
    (a, b) => a - b,
  );

const move = (state: DominoesState, level: BotLevel, rng = createRng(1)) =>
  core.apply(
    state,
    state.turn as Seat,
    dominoesBot.pick(core.view(state, state.turn as Seat), rng, level),
    { rng },
  );

/** Bots play on until `stop`, or the match ends. Every state on the way is returned. */
export function play(seed: number, level: BotLevel = 2, firstSeat: Seat = "p1") {
  const rng = createRng(seed);
  const states = [fresh(firstSeat, seed)];
  for (let i = 0; i < 2000 && !states.at(-1)?.winner; i++)
    states.push(move(states.at(-1) as DominoesState, level, rng));
  return states;
}
