export const VARIANT_IDS = ["klondike", "spider", "freecell"] as const;
export type VariantId = (typeof VARIANT_IDS)[number];

export interface KlondikeOptions {
  readonly variant: "klondike";
  readonly draw: 1 | 3;
  readonly redeals: number | null;
}

export interface SpiderOptions {
  readonly variant: "spider";
  readonly suits: 1 | 2 | 4;
  readonly dealOnEmpty: boolean;
}

export interface FreecellOptions {
  readonly variant: "freecell";
}

export type GameOptions = KlondikeOptions | SpiderOptions | FreecellOptions;

export interface DealSpec {
  readonly options: GameOptions;
  readonly seed: number;
}

export const MOVE_KINDS = [
  "draw",
  "recycle",
  "tt",
  "wt",
  "wf",
  "tf",
  "ft",
  "tc",
  "ct",
  "cf",
] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

export interface Move {
  readonly kind: MoveKind;
  readonly from: number;
  readonly to: number;
  readonly count: number;
}

export interface GameState {
  readonly options: GameOptions;
  readonly tableau: readonly (readonly number[])[];
  readonly down: readonly number[];
  readonly stock: readonly number[];
  readonly waste: readonly number[];
  readonly foundation: readonly number[];
  readonly cells: readonly number[];
  readonly moves: number;
  readonly score: number;
  readonly passes: number;
}

export const FREE_CELLS = 4;
export const EMPTY_CELL = -1;
export const SPIDER_RUNS = 8;
export const MAX_SEED = 0xffffffff;

export const klondikeOptions = (
  draw: 1 | 3 = 1,
  redeals: number | null = null,
): KlondikeOptions => ({
  variant: "klondike",
  draw,
  redeals,
});

export const spiderOptions = (suits: 1 | 2 | 4 = 1, dealOnEmpty = false): SpiderOptions => ({
  variant: "spider",
  suits,
  dealOnEmpty,
});

export const freecellOptions = (): FreecellOptions => ({ variant: "freecell" });

export const defaultOptions = (variant: VariantId): GameOptions => {
  if (variant === "klondike") return klondikeOptions();
  if (variant === "spider") return spiderOptions();
  return freecellOptions();
};

export const dealSpec = (options: GameOptions, seed: number): DealSpec => ({ options, seed });

export const isValidSeed = (seed: unknown): seed is number =>
  typeof seed === "number" && Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED;

export const optionsKey = (options: GameOptions): string => {
  if (options.variant === "klondike") {
    return `klondike-d${options.draw}${options.redeals === null ? "" : `-r${options.redeals}`}`;
  }
  if (options.variant === "spider") {
    return `spider-s${options.suits}${options.dealOnEmpty ? "-e" : ""}`;
  }
  return "freecell";
};

export const parseOptionsKey = (key: string): GameOptions | null => {
  const klondike = /^klondike-d([13])(?:-r(\d+))?$/.exec(key);
  if (klondike) {
    const draw = klondike[1] === "3" ? 3 : 1;
    return klondikeOptions(draw, klondike[2] === undefined ? null : Number(klondike[2]));
  }
  const spider = /^spider-s([124])(-e)?$/.exec(key);
  if (spider) {
    const suits = spider[1] === "4" ? 4 : spider[1] === "2" ? 2 : 1;
    return spiderOptions(suits, spider[2] !== undefined);
  }
  return key === "freecell" ? freecellOptions() : null;
};

export const dealId = (deal: DealSpec): string => `${optionsKey(deal.options)}:${deal.seed}`;
