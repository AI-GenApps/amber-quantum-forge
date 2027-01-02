import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { rummyBot } from "./bot";
import { core } from "./index";
import type { RummyAction, RummyState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

const SUITS = ["S", "B", "O", "C"];
/** Card ids from words such as "O7 C12": swords, clubs (bastos), coins and cups, then the number. */
export const cards = (text: string) =>
  text
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      const number = Number(word.slice(1));
      return SUITS.indexOf(word[0]!) * 10 + (number < 8 ? number - 1 : number - 3);
    });
export const card = (word: string) => cards(word)[0]!;

export const fresh = (firstSeat: Seat = "p1", seed = 1, mode: "friend" | "bot" = "friend") =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat,
    mode,
    level: mode === "bot" ? 2 : null,
  });

/** A deal with the given hands, the rest of the deck split into the pile card and the stock. */
export function deal(p1: string, p2: string, patch: Partial<RummyState> = {}): RummyState {
  const hands = { p1: cards(p1), p2: cards(p2) };
  const held = new Set([...hands.p1, ...hands.p2, ...(patch.pile ?? [])]);
  const rest = Array.from({ length: 40 }, (_, id) => id).filter((id) => !held.has(id));
  return {
    ...fresh(),
    hands,
    pile: patch.pile ?? rest.splice(-1),
    stock: rest,
    ...patch,
  };
}

/** Applies one legal action of the seat to move, and fails if it is refused. */
export function step(state: RummyState, action: RummyAction, seed = 1): RummyState {
  const seat = state.turn as Seat;
  if (!core.isLegal(state, seat, action))
    throw Error(`Refused ${JSON.stringify(action)} from ${seat}`);
  return core.apply(state, seat, action, { rng: createRng(seed) });
}

/** Bots play on until the match ends. Every state on the way is returned. */
export function play(seed: number, level: BotLevel = 2, firstSeat: Seat = "p1") {
  const rng = createRng(seed);
  const states = [fresh(firstSeat, seed)];
  for (let i = 0; i < 4000 && !states.at(-1)?.winner; i++) {
    const state = states.at(-1)!;
    const seat = state.turn!;
    states.push(
      core.apply(state, seat, rummyBot.pick(core.view(state, seat), rng, level)!, { rng }),
    );
  }
  return states;
}
