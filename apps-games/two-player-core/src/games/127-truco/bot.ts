import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { DECK40 } from "../../kits/deck40";
import { otherSeat, type Seat } from "../../match/seats";
import { envidoStake } from "./calls";
import { nextStake, SETS } from "./sets";
import { envidoChance, envidoOf } from "./strength";
import { handWinner, leader, trickWinner } from "./tricks";
import type { Trick, TrucoAction, TrucoView, Word } from "./types";

const SAMPLES: Record<BotLevel, number> = { 1: 12, 2: 24, 3: 60 };
/** How far above the break-even chance a raise is accepted. */
const MARGIN: Record<BotLevel, number> = { 1: 0.05, 2: 0.12, 3: 0.05 };
const CALLS: Record<BotLevel, number> = { 1: 0.75, 2: 0.65, 3: 0.6 };
const RAISES: Record<BotLevel, number> = { 1: 2, 2: 0.75, 3: 0.72 };
const BLUFFS: Record<BotLevel, number> = { 1: 0.02, 2: 0.06, 3: 0.13 };
/** The chance needed to play the hand of eleven. */
const ELEVEN: Record<BotLevel, number> = { 1: 0.5, 2: 0.45, 3: 0.42 };

/**
 * Hands the other seat could hold: unseen cards that fit what was played and announced, drawn at
 * most 400 times. If none fits the announced count, any unseen cards will do.
 */
function guesses(view: TrucoView, count: number, rng: Rng): number[][] {
  const them = otherSeat(view.you);
  const seen = new Set([...view.hand, ...view.table.p1, ...view.table.p2, view.vira]);
  const unseen = Array.from({ length: DECK40 }, (_, id) => id).filter((id) => !seen.has(id));
  const draw = () => rng.shuffle(unseen).slice(0, view.sizes[them]);
  const said = view.envido?.said[them] ?? null;
  const found: number[][] = [];
  for (let tries = 0; said !== null && tries < 400 && found.length < count; tries++) {
    const hand = draw();
    if (envidoOf([...view.table[them], ...hand]).count === said) found.push(hand);
  }
  if (found.length) return found;
  return Array.from({ length: count }, draw);
}

/** Lead the middle card; answer with the cheapest card that wins, otherwise throw the lowest. */
function simple(hand: readonly number[], beat: number | null) {
  const sorted = [...hand].sort((a, b) => a - b);
  if (beat === null) return sorted[Math.floor((sorted.length - 1) / 2)] as number;
  return sorted.find((strength) => strength > beat) ?? (sorted[0] as number);
}

/**
 * Plays one guessed deal on with the simple rule for both seats. `first` is the card `you` throws
 * next, if it has been chosen. Returns 1 for a win, 0 for a loss.
 */
function playOut(view: TrucoView, guess: readonly number[], first: number | null) {
  const set = SETS[view.rules];
  const you = view.you,
    them = otherSeat(you);
  const power = (card: number) => set.strength(card, view.vira);
  const hands = { [you]: view.hand.map(power), [them]: guess.map(power) } as Record<Seat, number[]>;
  const table = {
    [you]: view.table[you].map(power),
    [them]: view.table[them].map(power),
  } as Record<Seat, number[]>;
  const tricks: Trick[] = [...view.tricks];
  let forced = first === null ? null : power(first);
  const tied = set.tied(view.starter);
  let winner = handWinner(tricks, tied);
  while (winner === undefined) {
    const index = tricks.length;
    const lead = leader(tricks, view.starter, index);
    for (const seat of [lead, otherSeat(lead)]) {
      if (table[seat].length > index) continue;
      const beat = table[otherSeat(seat)][index] ?? null;
      const hand = hands[seat];
      const card = seat === you && forced !== null ? forced : simple(hand, beat);
      if (seat === you) forced = null;
      hand.splice(hand.indexOf(card), 1);
      table[seat].push(card);
    }
    tricks.push(trickWinner(table.p1[index] as number, table.p2[index] as number));
    winner = handWinner(tricks, tied);
  }
  return winner === you ? 1 : winner === null ? 0.5 : 0;
}

const rate = (view: TrucoView, samples: readonly number[][], first: number | null) =>
  samples.reduce((sum, guess) => sum + playOut(view, guess, first), 0) / samples.length;

/** The card to throw. */
function card(view: TrucoView, samples: readonly number[][], level: BotLevel, rng: Rng) {
  const power = (id: number) => SETS[view.rules].strength(id, view.vira);
  const them = otherSeat(view.you);
  if (level === 1) {
    const wild = rng.chance(0.25);
    if (wild) return rng.pick(view.hand);
    const led = view.table[them][view.tricks.length];
    const sorted = [...view.hand].sort((a, b) => power(a) - power(b));
    return (
      sorted.find((id) => led !== undefined && power(id) > power(led)) ?? (sorted[0] as number)
    );
  }
  let best = view.hand[0] as number,
    top = Number.NEGATIVE_INFINITY;
  for (const id of view.hand) {
    // Between cards that play out alike, the weaker goes first.
    const worth = rate(view, samples, id) - power(id) / 1000;
    if (worth > top) {
      top = worth;
      best = id;
    }
  }
  return best;
}

/** What to do about envido, or null to leave it alone. */
function envido(view: TrucoView, level: BotLevel): TrucoAction | null {
  const { you, mine, scores, target } = view;
  if (mine === null) return null;
  const them = otherSeat(you);
  const chance = envidoChance(mine, view.starter === you);
  const say = (word: Word): TrucoAction | null =>
    view.can.includes(word) ? { type: "say", word } : null;
  if (view.step !== "envido") {
    if (level === 1) return mine >= 28 ? say("envido") : null;
    if (level === 2) return mine >= 30 ? say("real") : mine >= 27 ? say("envido") : null;
    if (chance <= 0.68) return null;
    // A falta costs no more than the match when any envido won would end it for them.
    if (scores[them] + 2 >= target) return say("falta");
    return say(chance > 0.85 ? "real" : "envido");
  }
  const { yes, no } = envidoStake(view.chain, scores, target);
  // Refusing would lose the match at once.
  const must = scores[them] + no >= target;
  if (scores[you] + no < target) {
    if (level === 2 && mine >= 31) {
      const raise = say("real");
      if (raise) return raise;
    }
    if (level === 3 && chance > 0.9) {
      const raise = say(scores[them] + yes >= target ? "falta" : "real");
      if (raise) return raise;
    }
  }
  // Whoever calls envido holds a good count, so more than the even odds are needed.
  const needed = (yes - no) / (2 * yes);
  const edge = level === 1 ? 0.35 : level === 2 ? 0.45 : 0.5;
  return { type: "reply", yes: must || chance > Math.min(0.93, needed + edge) };
}

export const trucoBot: Bot<TrucoView, TrucoAction> = {
  pick(view, rng, level: BotLevel) {
    if (view.phase !== "play") return { type: "next" };
    // Drawn before the cards are looked at, so the draws do not depend on them.
    const bluff = rng.chance(BLUFFS[level]);
    const called = envido(view, level);
    if (called) return called;

    const { you, scores, target, value, raise } = view;
    const them = otherSeat(you);
    const raised = raise?.by === them || (value > 1 && view.can.includes("truco"));
    let samples = guesses(view, SAMPLES[level], rng);
    // Someone who raised likely holds the better half of what they could.
    if (level === 3 && raised) {
      const total = (hand: readonly number[]) =>
        hand.reduce((sum, id) => sum + SETS[view.rules].strength(id, view.vira), 0);
      samples = [...samples]
        .sort((a, b) => total(b) - total(a))
        .slice(0, Math.ceil(samples.length / 2));
    }
    const chance =
      view.step === "play" && view.turn === you
        ? Math.max(...view.hand.map((id) => rate(view, samples, id)))
        : rate(view, samples, null);
    if (view.step === "eleven") return { type: "reply", yes: chance > ELEVEN[level] };
    const truco: TrucoAction = { type: "say", word: "truco" };
    const may = view.can.includes("truco");
    // No raise is offered when the hand as it stands already wins the match.
    const enough = scores[you] + (raise?.to ?? value) >= target;

    if (raise) {
      const must = scores[them] + value >= target;
      if (may && !enough && chance > RAISES[level]) return truco;
      const needed = (raise.to - value) / (2 * raise.to);
      return { type: "reply", yes: must || chance > needed + MARGIN[level] };
    }
    if (may && !enough) {
      if (chance > (value > 1 ? RAISES[level] : CALLS[level])) return truco;
      const next = nextStake(view.rules, value);
      // A bluff is never the last raise there is.
      if (bluff && chance < 0.35 && next !== null && nextStake(view.rules, next) !== null)
        return truco;
    }
    if (level > 1 && chance < 0.08 && value === 1 && scores[them] + 1 < target)
      return { type: "leave" };
    return { type: "throw", card: card(view, samples, level, rng) };
  },
};
