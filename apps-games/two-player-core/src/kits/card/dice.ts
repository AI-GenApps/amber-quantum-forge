import type { Rng } from "@web-games/kit";

export const rollDie = (rng: Rng, sides = 6): number => {
  if (!Number.isInteger(sides) || sides < 2) {
    throw new RangeError(`rollDie: a die needs 2 or more sides, got ${sides}`);
  }
  return rng.range(1, sides);
};

export const rollDice = (count: number, rng: Rng, sides = 6): number[] =>
  Array.from({ length: count }, () => rollDie(rng, sides));

/** A set of dice with held flags and rolls left, as one turn of a "roll up to N times" game. */
export interface DiceHand {
  /** Face values; all 0 before the first roll of the turn. */
  readonly values: readonly number[];
  readonly held: readonly boolean[];
  readonly rollsLeft: number;
  readonly sides: number;
}

export const startHand = (count = 5, rolls = 3, sides = 6): DiceHand => {
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(rolls) || rolls < 1) {
    throw new RangeError("startHand: needs at least one die and one roll");
  }
  return {
    values: Array.from({ length: count }, () => 0),
    held: Array.from({ length: count }, () => false),
    rollsLeft: rolls,
    sides,
  };
};

export const hasRolled = (hand: DiceHand): boolean => hand.values.every((v) => v > 0);

/** Rolls every die that is not held (all of them on the first roll). Throws when no roll is left. */
export const rollHand = (hand: DiceHand, rng: Rng): DiceHand => {
  if (hand.rollsLeft <= 0) throw new Error("rollHand: no rolls left this turn");
  const fresh = !hasRolled(hand);
  return {
    ...hand,
    values: hand.values.map((v, i) => (fresh || !hand.held[i] ? rollDie(rng, hand.sides) : v)),
    held: fresh ? hand.held.map(() => false) : hand.held,
    rollsLeft: hand.rollsLeft - 1,
  };
};

/** Holds or releases one die. Only after the first roll. */
export const toggleHold = (hand: DiceHand, index: number): DiceHand => {
  if (!hasRolled(hand)) throw new Error("toggleHold: roll the dice first");
  if (!Number.isInteger(index) || index < 0 || index >= hand.values.length) {
    throw new RangeError(`toggleHold: no die at index ${index}`);
  }
  return { ...hand, held: hand.held.map((h, i) => (i === index ? !h : h)) };
};

/** How many dice show each face; index 0 is face 1. */
export const faceCounts = (values: readonly number[], sides = 6): number[] => {
  const counts = Array.from({ length: sides }, () => 0);
  for (const v of values) {
    if (v >= 1 && v <= sides) counts[v - 1] = (counts[v - 1] ?? 0) + 1;
  }
  return counts;
};

export const sumDice = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** Size of the largest group of equal faces (3 for a three of a kind). */
export const maxOfAKind = (values: readonly number[], sides = 6): number =>
  Math.max(0, ...faceCounts(values, sides));

/** Length of the longest run of consecutive faces (1 2 3 4 is 4). */
export const longestRun = (values: readonly number[], sides = 6): number => {
  let best = 0;
  let run = 0;
  for (const count of faceCounts(values, sides)) {
    run = count > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};
