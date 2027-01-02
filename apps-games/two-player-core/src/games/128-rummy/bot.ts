import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { DECK40, rank40, suit40 } from "../../kits/deck40";
import { bestGroups, looseAfterDrop, looseOf, total } from "./groups";
import { LIMIT } from "./rules";
import type { RummyAction, RummyView } from "./types";

const without = (cards: readonly number[], card: number) => cards.filter((c) => c !== card);
const oneRun = (cards: readonly number[]) => {
  const sorted = [...cards].sort((a, b) => a - b);
  return (
    suit40(sorted[0]!) === suit40(sorted[6]!) && sorted[6]! - sorted[0]! === 6 && cards.length === 7
  );
};

/** Cards this seat cannot place: they may be in the stock or in the other hand. */
function unseenBy(view: RummyView) {
  const seen = new Set([...view.hand, ...view.pile, ...view.known]);
  return Array.from({ length: DECK40 }, (_, id) => id).filter((id) => !seen.has(id));
}

/** Pairs among the loose cards that one more card could turn into a group. */
function near(cards: readonly number[]) {
  const { loose } = bestGroups(cards);
  let found = 0;
  for (let i = 0; i < loose.length; i++)
    for (let j = i + 1; j < loose.length; j++) {
      const a = loose[i]!,
        b = loose[j]!;
      if (rank40(a) === rank40(b)) found += 1;
      else if (suit40(a) === suit40(b)) {
        const gap = Math.abs(a - b);
        found += gap === 1 ? 1 : gap === 2 ? 0.5 : 0;
      }
    }
  return found;
}

/** The average points left after the next card, whichever unseen one it is. */
function ahead(hand: readonly number[], unseen: readonly number[]) {
  let sum = 0;
  for (const card of unseen) sum += looseAfterDrop([...hand, card]);
  return sum / unseen.length;
}

/** Whether the other seat has shown it collects around this card. */
const feeds = (view: RummyView, card: number) =>
  view.known.some(
    (held) =>
      rank40(held) === rank40(card) ||
      (suit40(held) === suit40(card) && Math.abs(held - card) <= 2),
  );

/** How bad it is to keep this hand after putting `card` down; lower is better. */
function cost(view: RummyView, level: BotLevel, card: number, unseen: readonly number[], rng: Rng) {
  const kept = without(view.hand, card);
  const now = looseOf(kept);
  if (level === 1) return now + rng.next() * 6;
  if (level === 2) return now - 1.5 * near(kept);
  return ahead(kept, unseen) + now * 0.5 + (feeds(view, card) ? 3 : 0);
}

function discard(view: RummyView, level: BotLevel, rng: Rng): RummyAction {
  const unseen = unseenBy(view);
  let best = 0,
    top = Number.POSITIVE_INFINITY;
  for (const card of view.hand) {
    if (card === view.taken) continue;
    // Between equals the dearer card goes.
    const worth = cost(view, level, card, unseen, rng) - total([card]) / 100;
    if (worth < top) {
      top = worth;
      best = card;
    }
  }
  return { type: "drop", card: best };
}

/** The close to make, or null to play on. */
function closing(view: RummyView, level: BotLevel, rng: Rng): RummyAction | null {
  // Drawn before the cards are looked at, so the draws do not depend on them.
  const wait = rng.chance(0.5);
  let best: number | null = null,
    left = LIMIT + 1;
  for (const card of view.canClose) {
    const kept = without(view.hand, card);
    const loose = oneRun(kept) ? -1 : looseOf(kept);
    if (loose < left) {
      left = loose;
      best = card;
    }
  }
  if (best === null) return null;
  if (level === 3 && left > 0 && wait && view.turns < 9) {
    const kept = without(view.hand, best);
    const clean = unseenBy(view).filter((card) => looseAfterDrop([...kept, card]) === 0);
    if (clean.length >= 3) return null;
  }
  return { type: "close", card: best };
}

/** Whether to take the top discard rather than draw. */
function wants(view: RummyView, level: BotLevel) {
  const top = view.pile.at(-1)!;
  const held = [...view.hand, top];
  let after = Number.POSITIVE_INFINITY,
    best = view.hand[0]!;
  for (const card of view.hand) {
    const kept = without(held, card);
    if (oneRun(kept)) return true;
    const loose = looseOf(kept);
    if (loose < after) {
      after = loose;
      best = card;
    }
  }
  if (view.turns >= 2 && after <= LIMIT) return true;
  const now = looseOf(view.hand);
  if (level === 1) return now - after > 4;
  if (level === 2) return now - after > 1;
  const unseen = unseenBy(view);
  const kept = without(held, best);
  // The pile card against the average of the cards that could be drawn instead.
  return ahead(kept, unseen) + after * 0.5 < ahead(view.hand, unseen) * 1.5 - 1;
}

export const rummyBot: Bot<RummyView, RummyAction> = {
  pick(view, rng, level: BotLevel) {
    if (view.phase !== "play") return { type: "next" };
    if (view.step === "take")
      return {
        type: "take",
        from: view.pile.length && wants(view, level) ? "pile" : "stock",
      };
    return closing(view, level, rng) ?? discard(view, level, rng);
  },
};
