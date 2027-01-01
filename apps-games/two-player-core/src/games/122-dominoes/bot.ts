import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { otherSeat } from "../../match/seats";
import { lays, openEnds } from "./rules";
import { has, isDouble, other, pips, TILES } from "./tiles";
import type { DominoesAction, DominoesView } from "./types";

const GUESSES = 20;
const PLAYOUT = 60;

type Lay = Extract<DominoesAction, { type: "lay" }>;

/** The open numbers after a lay; -1 marks a table with no tiles yet. */
function after(left: number, right: number, move: Lay): [number, number] {
  if (left < 0) return TILES[move.tile] as [number, number];
  return move.end === "left" ? [other(move.tile, left), right] : [left, other(move.tile, right)];
}

/** Medium's rule: the best immediate gain. `missing` is a bit for each number the rival lacks. */
function value(hand: readonly number[], missing: number, ends: [number, number], tile: number) {
  const [left, right] = ends;
  let score = pips(tile) + (isDouble(tile) ? 4 : 0);
  for (const kept of hand) if (kept !== tile && (has(kept, left) || has(kept, right))) score += 3;
  if (missing & (1 << left)) score += 6;
  if (right !== left && missing & (1 << right)) score += 6;
  return score;
}

function best<T>(items: readonly T[], score: (item: T) => number, rng: Rng): T {
  let top = Number.NEGATIVE_INFINITY,
    found: T[] = [];
  for (const item of items) {
    const now = score(item);
    if (now > top) {
      top = now;
      found = [item];
    } else if (now === top) found.push(item);
  }
  return found[found.length > 1 ? rng.int(found.length) : 0] as T;
}

const bits = (numbers: readonly number[]) => numbers.reduce((all, n) => all | (1 << n), 0);
const total = (hand: readonly number[]) => hand.reduce((sum, tile) => sum + pips(tile), 0);

/** Plays a guessed deal out with the medium rule for both seats; the points for the first seat. */
function playOut(
  hands: [number[], number[]],
  stock: number[],
  ends: [number, number],
  missing: [number, number],
): number {
  let [left, right] = ends,
    passes = 0,
    turn = 1;
  for (let step = 0; step < PLAYOUT; step++) {
    const hand = hands[turn] as number[];
    const rival = missing[1 - turn] as number;
    let move: Lay | undefined,
      top = -1;
    for (const tile of hand)
      for (const end of ["left", "right"] as const) {
        if (!has(tile, end === "left" ? left : right)) continue;
        const next: Lay = { type: "lay", tile, end };
        const score = value(hand, rival, after(left, right, next), tile);
        if (score > top) {
          top = score;
          move = next;
        }
      }
    if (move) {
      [left, right] = after(left, right, move);
      hand.splice(hand.indexOf(move.tile), 1);
      passes = 0;
      if (!hand.length) {
        const points = total(hands[1 - turn] as number[]);
        return turn === 0 ? points : -points;
      }
    } else {
      missing[turn] = (missing[turn] as number) | (1 << left) | (1 << right);
      const drawn = stock.pop();
      if (drawn !== undefined) {
        hand.push(drawn);
        continue;
      }
      if (++passes >= 2) return total(hands[1]) - total(hands[0]);
    }
    turn = 1 - turn;
  }
  return 0;
}

/** Hard: guesses the hidden tiles and keeps the lay that gains most over all the guesses. */
function sample(view: DominoesView, moves: readonly Lay[], rng: Rng): Lay {
  const you = view.you,
    them = otherSeat(you);
  const seen = new Set([...view.hand, ...view.chain.map((link) => link.tile)]);
  const unseen = TILES.map((_, id) => id).filter((id) => !seen.has(id));
  const lacks = view.missing[them];
  const guesses = Array.from({ length: GUESSES }, () => {
    const shuffled = rng.shuffle(unseen);
    const likely = shuffled.filter((tile) => !lacks.some((n) => has(tile, n)));
    const rest = shuffled.filter((tile) => lacks.some((n) => has(tile, n)));
    const order = [...likely, ...rest];
    return {
      theirs: order.slice(0, view.sizes[them]),
      stock: rng.shuffle(order.slice(view.sizes[them])),
    };
  });
  const [left, right] = openEnds(view.chain) ?? [-1, -1];
  const known = bits(view.missing[you]);
  return best(
    moves,
    (move) => {
      let sum = 0;
      for (const guess of guesses) {
        const hand = view.hand.filter((tile) => tile !== move.tile);
        sum += hand.length
          ? playOut([hand, [...guess.theirs]], [...guess.stock], after(left, right, move), [
              known,
              bits(lacks),
            ])
          : total(guess.theirs);
      }
      // The medium rule settles lays that play out alike.
      return (
        sum / GUESSES + value(view.hand, bits(lacks), after(left, right, move), move.tile) / 1000
      );
    },
    rng,
  );
}

export const dominoesBot: Bot<DominoesView, DominoesAction> = {
  pick(view, rng, level: BotLevel) {
    if (view.phase === "summary") return { type: "next" };
    const moves = lays(view.hand, view.chain);
    if (!moves.length) return { type: view.stock ? "draw" : "pass" };
    if (moves.length === 1) return moves[0] as Lay;
    if (level === 1)
      return rng.chance(0.75) ? rng.pick(moves) : best(moves, (m) => pips(m.tile), rng);
    if (level === 3) return sample(view, moves, rng);
    const [left, right] = openEnds(view.chain) ?? [-1, -1];
    const lacks = bits(view.missing[otherSeat(view.you)]);
    return best(moves, (move) => value(view.hand, lacks, after(left, right, move), move.tile), rng);
  },
};
