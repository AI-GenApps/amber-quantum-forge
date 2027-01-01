import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { tintBot } from "./bot";
import { DECK, FACES, type Kind } from "./deck";
import { core } from "./index";
import type { TintState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

/** The id of a card; `copy` picks between twins. */
export const id = (color: number, what: number | Exclude<Kind, "number">, copy = 0): number => {
  const found = FACES.flatMap((face, card) => {
    const match =
      typeof what === "number"
        ? face.kind === "number" && face.value === what && face.color === color
        : face.kind === what && (what === "any" || what === "any3" || face.color === color);
    return match ? [card] : [];
  });
  return found[copy] as number;
};

export const SUN = 0,
  WAVE = 1,
  BLOOM = 2,
  NIGHT = 3;

export const fresh = (firstSeat: Seat = "p1", seed = 1, mode: "friend" | "bot" = "friend") =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat,
    mode,
    level: mode === "bot" ? 2 : null,
  });

/** A hand-built deal on a Sun 1, with a few spare cards in the pile. */
export const table = (patch: Partial<TintState>): TintState => ({
  ...fresh(),
  pile: [id(WAVE, 7, 1), id(BLOOM, 7, 1), id(NIGHT, 7, 1), id(WAVE, 6, 1)],
  played: [id(SUN, 1)],
  color: SUN,
  ...patch,
});

export const allCards = (state: TintState): number[] =>
  [...state.hands.p1, ...state.hands.p2, ...state.pile, ...state.played].sort((a, b) => a - b);

export const EVERY_CARD = Array.from({ length: DECK }, (_, card) => card);

const move = (state: TintState, level: BotLevel, rng = createRng(1)) =>
  core.apply(
    state,
    state.turn as Seat,
    tintBot.pick(core.view(state, state.turn as Seat), rng, level),
    { rng },
  );

/** Bots play on until the match ends. Every state on the way is returned. */
export function play(seed: number, level: BotLevel = 2, firstSeat: Seat = "p1") {
  const rng = createRng(seed);
  const states = [fresh(firstSeat, seed)];
  for (let i = 0; i < 4000 && !states.at(-1)?.winner; i++)
    states.push(move(states.at(-1) as TintState, level, rng));
  return states;
}
