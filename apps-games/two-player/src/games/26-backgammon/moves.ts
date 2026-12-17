import type { Seat } from "@web-games/two-player-core";
import {
  type BackgammonView,
  destination,
  legalMoves,
  type MoveSource,
} from "@web-games/two-player-core/games/26-backgammon";
import type { Spot } from "./geometry";

/** One legal single-die move with the place it lands: a point index or `"off"`. */
export interface Option {
  readonly from: MoveSource;
  readonly die: number;
  readonly to: number | "off";
}

export const optionsOf = (view: BackgammonView, seat: Seat): readonly Option[] =>
  legalMoves(view, seat).map(({ from, die }) => ({
    from,
    die,
    to: destination(seat, from, die) ?? "off",
  }));

/** The checkers that can move now (the bar, or points), without repeats. */
export const sourcesOf = (options: readonly Option[]): readonly Spot[] => [
  ...new Set(options.map((o) => o.from)),
];

/**
 * Where the checker at `from` can land, with the die each landing uses. When two dice reach the
 * same place (bearing off) the lower die is used, or the higher when `high` is set.
 */
export const targetsFor = (
  options: readonly Option[],
  from: MoveSource,
  high: boolean,
): ReadonlyMap<Spot, number> => {
  const found = new Map<Spot, number>();
  for (const option of options) {
    if (option.from !== from) continue;
    const key: Spot = option.to;
    const known = found.get(key);
    if (known === undefined || (high ? option.die > known : option.die < known)) {
      found.set(key, option.die);
    }
  }
  return found;
};

/** True when the same landing can be reached with two different dice (the dice swap matters). */
export const hasDieChoice = (options: readonly Option[], from: MoveSource): boolean => {
  const dice = new Map<Spot, Set<number>>();
  for (const option of options) {
    if (option.from !== from) continue;
    const set = dice.get(option.to) ?? new Set<number>();
    set.add(option.die);
    dice.set(option.to, set);
  }
  return [...dice.values()].some((set) => set.size > 1);
};

/** Milliseconds before a turn with exactly one legal move plays it. */
export const AUTO_PLAY_MS = 600;

/** The only legal move of a turn, if there is exactly one. */
export const onlyMove = (options: readonly Option[]): Option | null =>
  options.length === 1 ? (options[0] ?? null) : null;

/** Dice as the strip draws them: the roll, which are spent, and how many plays remain on doubles. */
export interface DiceShown {
  readonly values: readonly number[];
  readonly spent: readonly boolean[];
  /** Plays left on doubles, else 0. */
  readonly left: number;
}

export const diceShown = (view: BackgammonView, seat: Seat): DiceShown | null => {
  const roll = view.roll;
  if (roll === null || roll.seat !== seat) return null;
  const live = view.turn === seat && view.phase === "move";
  const [a, b] = roll.dice;
  if (a === b) {
    const left = live ? view.remaining.length : 0;
    return { values: [a, b], spent: [left === 0, left === 0], left: live ? left : 0 };
  }
  const pool = live ? [...view.remaining] : [];
  const spent = [a, b].map((value) => {
    const at = pool.indexOf(value);
    if (at < 0) return true;
    pool.splice(at, 1);
    return false;
  });
  return { values: [a, b], spent, left: 0 };
};
