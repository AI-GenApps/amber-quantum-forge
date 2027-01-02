import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { trucoBot } from "./bot";
import { core } from "./index";
import type { Rules } from "./sets";
import type { TrucoAction, TrucoState, Word } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

/** The id of a Spanish card, by its printed number. */
export const id = (suit: "swords" | "clubs" | "coins" | "cups", number: number) =>
  ["swords", "clubs", "coins", "cups"].indexOf(suit) * 10 + (number < 8 ? number - 1 : number - 3);

export const fresh = (
  firstSeat: Seat = "p1",
  seed = 1,
  mode: "friend" | "bot" = "friend",
  rules: Rules = "ar",
) =>
  core.init({
    seed,
    options: { rules },
    rng: createRng(seed),
    firstSeat,
    mode,
    level: mode === "bot" ? 2 : null,
  });

/** A hand with the given cards, as just dealt. */
export function deal(p1: number[], p2: number[], patch: Partial<TrucoState> = {}): TrucoState {
  return {
    ...fresh(patch.starter ?? "p1", 1, "friend", patch.rules),
    dealt: { p1: [...p1], p2: [...p2] },
    hands: { p1: [...p1], p2: [...p2] },
    ...patch,
  };
}

/** Applies one legal action of the seat to move, and fails if it is refused. */
export function step(state: TrucoState, action: TrucoAction): TrucoState {
  const seat = state.turn as Seat;
  if (!core.isLegal(state, seat, action))
    throw Error(`Refused ${JSON.stringify(action)} from ${seat}`);
  return core.apply(state, seat, action, { rng: createRng(1) });
}

export const toss = (state: TrucoState, card: number) => step(state, { type: "throw", card });
export const say = (state: TrucoState, word: Word) => step(state, { type: "say", word });
export const reply = (state: TrucoState, yes: boolean) => step(state, { type: "reply", yes });

const move = (state: TrucoState, level: BotLevel, rng = createRng(1)) =>
  core.apply(
    state,
    state.turn as Seat,
    trucoBot.pick(core.view(state, state.turn as Seat), rng, level),
    { rng },
  );

/** Bots play on until the match ends. Every state on the way is returned. */
export function play(
  seed: number,
  level: BotLevel = 2,
  firstSeat: Seat = "p1",
  rules: Rules = "ar",
) {
  const rng = createRng(seed);
  const states = [fresh(firstSeat, seed, "friend", rules)];
  for (let i = 0; i < 4000 && !states.at(-1)?.winner; i++)
    states.push(move(states.at(-1) as TrucoState, level, rng));
  return states;
}
