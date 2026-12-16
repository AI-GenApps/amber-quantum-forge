import { DICE_COUNT, type SheetConfig, scoreRow } from "./sheet";

/** One way a set of freshly rolled dice can land, as a sorted multiset with its probability. */
interface Outcome {
  readonly faces: readonly number[];
  readonly weight: number;
}

const SIDES = 6;
const outcomeCache = new Map<number, readonly Outcome[]>();

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

/** Every multiset of `count` dice with the chance that it comes up: at most 252 for five dice. */
export const outcomesOf = (count: number): readonly Outcome[] => {
  const cached = outcomeCache.get(count);
  if (cached) return cached;
  const out: Outcome[] = [];
  const walk = (faces: number[], min: number): void => {
    if (faces.length === count) {
      const copies = new Map<number, number>();
      for (const f of faces) copies.set(f, (copies.get(f) ?? 0) + 1);
      let ways = factorial(count);
      for (const c of copies.values()) ways /= factorial(c);
      out.push({ faces: faces.slice(), weight: ways / SIDES ** count });
      return;
    }
    for (let f = min; f <= SIDES; f += 1) walk([...faces, f], f);
  };
  walk([], 1);
  outcomeCache.set(count, out);
  return out;
};

/** Order-free key of a dice set: the faces in ascending order as base-7 digits. */
export const diceKey = (dice: readonly number[]): number => {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) counts[d] = (counts[d] ?? 0) + 1;
  let key = 0;
  for (let face = 1; face <= SIDES; face += 1) {
    for (let n = counts[face] ?? 0; n > 0; n -= 1) key = key * 7 + face;
  }
  return key;
};

export interface EvalContext {
  readonly config: SheetConfig;
  /** Rows the bot may still fill. */
  readonly open: readonly number[];
  /** Sum of the bonus rows already filled. */
  readonly upperSum: number;
  /** 0 ignores the bonus, 1 counts it fully. */
  readonly bonusWeight: number;
  /** Sum of the par of the bonus rows still open (what the bonus could still reach). */
  readonly reachOpen: number;
  /** How likely the bonus looks now, before this turn's row is written. */
  readonly oddsBefore: number;
  readonly best: Map<number, BestRow>;
  readonly oneRoll: Map<number, number>;
  readonly twoRolls: Map<number, number>;
  readonly onePast: Map<number, number>;
}

export interface BestRow {
  readonly row: number;
  readonly value: number;
}

/** Par of a bonus row: three of its face on average. */
const bonusPar = (row: number): number => (row + 1) * 3;

/** How likely the bonus still looks: `sum` so far plus `reach` more, against the threshold. */
const bonusOdds = (threshold: number, sum: number, reach: number): number =>
  sum >= threshold ? 1 : Math.min(1, Math.max(0, 0.5 + (sum + reach - threshold) / 12));

export const createContext = (
  config: SheetConfig,
  open: readonly number[],
  upperSum: number,
  bonusWeight: number,
): EvalContext => {
  const bonus = config.bonus;
  const reachOpen = bonus
    ? open.filter((row) => bonus.rows.includes(row)).reduce((sum, row) => sum + bonusPar(row), 0)
    : 0;
  return {
    config,
    open,
    upperSum,
    bonusWeight,
    reachOpen,
    oddsBefore: bonus ? bonusOdds(bonus.threshold, upperSum, reachOpen) : 0,
    best: new Map(),
    oneRoll: new Map(),
    twoRolls: new Map(),
    onePast: new Map(),
  };
};

const pointsTables = new WeakMap<SheetConfig, Map<number, readonly number[]>>();

/** The points every row of the sheet scores for these dice, remembered per sheet and dice set. */
const pointsTable = (config: SheetConfig, dice: readonly number[]): readonly number[] => {
  let table = pointsTables.get(config);
  if (!table) {
    table = new Map();
    pointsTables.set(config, table);
  }
  const key = diceKey(dice);
  let points = table.get(key);
  if (!points) {
    points = config.rows.map((row) => row.score(dice));
    table.set(key, points);
  }
  return points;
};

/** Points above par for `row`, plus the change in the bonus outlook; the bot's value of filling it. */
export const rowValue = (ctx: EvalContext, row: number, dice: readonly number[]): number => {
  const def = ctx.config.rows[row];
  const bonus = ctx.config.bonus;
  if (!def) throw new RangeError(`${ctx.config.id}: no row ${row}`);
  const points = pointsTable(ctx.config, dice)[row] as number;
  const value = points - def.par;
  if (!bonus || ctx.bonusWeight === 0 || !bonus.rows.includes(row)) return value;
  const odds = bonusOdds(bonus.threshold, ctx.upperSum + points, ctx.reachOpen - bonusPar(row));
  return value + ctx.bonusWeight * bonus.points * (odds - ctx.oddsBefore);
};

/** The best open row for these dice. */
export const bestRow = (ctx: EvalContext, dice: readonly number[]): BestRow => {
  const key = diceKey(dice);
  const known = ctx.best.get(key);
  if (known) return known;
  let best: BestRow = { row: -1, value: Number.NEGATIVE_INFINITY };
  for (const row of ctx.open) {
    const value = rowValue(ctx, row, dice);
    if (value > best.value) best = { row, value };
  }
  ctx.best.set(key, best);
  return best;
};

/** All the rows tied for best (within a hair), for seeded tie-breaks. */
export const bestRows = (ctx: EvalContext, dice: readonly number[]): number[] => {
  const top = bestRow(ctx, dice).value;
  return ctx.open.filter((row) => rowValue(ctx, row, dice) >= top - 1e-9);
};

export const maskOf = (bits: number): boolean[] =>
  Array.from({ length: DICE_COUNT }, (_, i) => (bits >> i) % 2 === 1);

/** The faces of the dice a hold choice keeps. */
const heldOf = (dice: readonly number[], bits: number): number[] =>
  dice.filter((_, i) => (bits >> i) % 2 === 1);

/** Expected value of `after` over every way the dice that are not held can land. */
const average = (held: readonly number[], after: (landed: readonly number[]) => number): number =>
  outcomesOf(DICE_COUNT - held.length).reduce(
    (sum, outcome) => sum + outcome.weight * after([...held, ...outcome.faces]),
    0,
  );

const cached = (memo: Map<number, number>, held: readonly number[], make: () => number): number => {
  const key = diceKey(held);
  const known = memo.get(key);
  if (known !== undefined) return known;
  const value = make();
  memo.set(key, value);
  return value;
};

/** Value of keeping `held` and rolling the rest once, then writing the best row. */
const oneRoll = (ctx: EvalContext, held: readonly number[]): number =>
  cached(ctx.oneRoll, held, () => average(held, (landed) => bestRow(ctx, landed).value));

/** Value of a spot with one roll left: write the best row now, or hold some dice and roll once. */
const oneRollLeft = (ctx: EvalContext, dice: readonly number[]): number => {
  let value = bestRow(ctx, dice).value;
  for (let bits = 0; bits < 2 ** DICE_COUNT; bits += 1) {
    value = Math.max(value, oneRoll(ctx, heldOf(dice, bits)));
  }
  return value;
};

/** Value of keeping `held` and rolling the rest, with one more roll to follow the landing. */
const twoRolls = (ctx: EvalContext, held: readonly number[]): number =>
  cached(ctx.twoRolls, held, () =>
    average(held, (landed) => cached(ctx.onePast, landed, () => oneRollLeft(ctx, landed))),
  );

export interface HoldChoice {
  readonly bits: number;
  readonly value: number;
}

/**
 * Every hold choice (bit i set holds die i) with its expected value. `depth` 1 looks at the next
 * roll only, 2 at the next two (with the option to stop after the first of them).
 */
export const holdChoices = (
  ctx: EvalContext,
  dice: readonly number[],
  depth: 1 | 2,
): readonly HoldChoice[] =>
  Array.from({ length: 2 ** DICE_COUNT }, (_, bits) => {
    const held = heldOf(dice, bits);
    return { bits, value: depth === 2 ? twoRolls(ctx, held) : oneRoll(ctx, held) };
  });

/** Points a row would score for the dice (a thin wrapper kept here so the bot has one import). */
export const pointsFor = (config: SheetConfig, row: number, dice: readonly number[]): number =>
  scoreRow(config, row, dice);
