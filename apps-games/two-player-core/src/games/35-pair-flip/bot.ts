import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { FlipAction, PairFlipView, Reveal } from "./types";

export interface MemoryLevel {
  /** Chance that a card the bot saw is remembered at all. */
  remember: number;
  /** Cards shown more than this many attempts ago are forgotten. */
  forgetAfter: number;
  /** Hard bot only: no forgetting until this many pairs are gone. Others use 0. */
  keepUntilPairs: number;
  /** Medium and hard prefer unseen cards for a first flip; easy flips at random. */
  scout: boolean;
}

export const MEMORY_LEVELS: LevelTable<MemoryLevel> = {
  1: { remember: 0.35, forgetAfter: 4, keepUntilPairs: 0, scout: false },
  2: { remember: 0.65, forgetAfter: 8, keepUntilPairs: 0, scout: true },
  3: { remember: 0.92, forgetAfter: 12, keepUntilPairs: 5, scout: true },
};

/** Steps the bot waits per flip (0.8, 0.6, 0.4 s); the runner reads it as `botThinkTicks`. */
export const FLIP_THINK_TICKS: LevelTable<number> = { 1: 48, 2: 36, 3: 24 };

/** A stable pseudo-random number in [0, 1) for one sighting, so the bot's memory does not change between asks. */
const sightingRoll = (seat: string, reveal: Reveal): number => {
  let h = seat === "p1" ? 0x811c9dc5 : 0x1b873593;
  for (const part of [reveal.pos, reveal.symbol, reveal.attempt]) {
    h = Math.imul(h ^ (part + 0x9e3779b9), 0x01000193) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
  }
  return (h >>> 0) / 0x100000000;
};

/**
 * What the bot remembers, built only from the public reveal history: position to symbol, for cards
 * still on the table. Each sighting passes a seeded roll once and expires with age.
 */
export const recall = (view: PairFlipView, level: BotLevel): Map<number, number> => {
  const setting = MEMORY_LEVELS[level];
  const memory = new Map<number, number>();
  const keepAll = view.pairs.p1 + view.pairs.p2 < setting.keepUntilPairs;
  for (const reveal of view.history) {
    if (view.cards[reveal.pos]?.state === "claimed") continue;
    const age = view.attempts - reveal.attempt;
    if (!keepAll && age > setting.forgetAfter) continue;
    if (sightingRoll(view.you, reveal) < setting.remember) memory.set(reveal.pos, reveal.symbol);
  }
  return memory;
};

const faceDown = (view: PairFlipView): number[] =>
  view.cards.flatMap((card, pos) => (card.state === "claimed" || pos === view.first ? [] : [pos]));

/** A remembered pair: two different positions holding one symbol. */
const knownPair = (memory: Map<number, number>): number | null => {
  const seen = new Map<number, number>();
  for (const [pos, symbol] of memory) {
    if (seen.has(symbol)) return seen.get(symbol) as number;
    seen.set(symbol, pos);
  }
  return null;
};

export const choose = (view: PairFlipView, rng: Rng, level: BotLevel): number => {
  const memory = recall(view, level);
  const options = faceDown(view);
  if (view.first !== null) {
    const symbol = view.cards[view.first];
    const wanted = symbol && symbol.state !== "down" ? symbol.symbol : -1;
    for (const [pos, remembered] of memory) {
      if (remembered === wanted && pos !== view.first) return pos;
    }
    const unseen = options.filter((pos) => !memory.has(pos));
    return rng.pick(unseen.length > 0 ? unseen : options);
  }
  const pair = knownPair(memory);
  if (pair !== null) return pair;
  if (!MEMORY_LEVELS[level].scout) return rng.pick(options);
  const unseen = options.filter((pos) => !memory.has(pos));
  return rng.pick(unseen.length > 0 ? unseen : options);
};

/**
 * Scripted memory bot. It reads only the view (face-down cards carry no symbol), so it cannot peek.
 * It holds no state: its memory is rebuilt from the public history on every ask.
 */
export const createPairFlipBot = (): Bot<PairFlipView, FlipAction | null> => ({
  pick: (view, rng, level) => ({ flip: choose(view, rng, level) }),
});
