import type { SheetConfig } from "@web-games/two-player-core/games/10-dice-sheet";
import { CLASSIC_SHEET } from "@web-games/two-player-core/games/10-dice-sheet";

/** One small drawing in a row icon. `die` is a mini die showing `pips`; `bar` is a rising step. */
export type Glyph =
  | { readonly kind: "die"; readonly pips: number }
  | {
      readonly kind:
        | "dot"
        | "ring"
        | "square"
        | "circle"
        | "diamond"
        | "triangle"
        | "star"
        | "bar"
        | "wild";
    };

export interface RowStyle {
  readonly glyphs: readonly Glyph[];
}

/** How a sheet config is drawn: the look, the two blocks and a style for every row. */
export interface SheetSpec {
  readonly config: SheetConfig;
  readonly theme: "paper" | "cocoa";
  /** Row indices of the left and the right block. */
  readonly blocks: readonly [readonly number[], readonly number[]];
  readonly rows: readonly RowStyle[];
}

const die = (pips: number): Glyph => ({ kind: "die", pips });
export const many = (kind: Exclude<Glyph["kind"], "die">, count: number): Glyph[] =>
  Array.from({ length: count }, () => ({ kind }) as Glyph);

export const UPPER_STYLES: readonly RowStyle[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  glyphs: [die(n)],
}));

/** Game 10: Ones to Sixes with the bonus on the left, the seven combinations on the right. */
export const CLASSIC_SPEC: SheetSpec = {
  config: CLASSIC_SHEET,
  theme: "paper",
  blocks: [
    [0, 1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10, 11, 12],
  ],
  rows: [
    ...UPPER_STYLES,
    { glyphs: many("dot", 3) },
    { glyphs: many("dot", 4) },
    { glyphs: [...many("dot", 3), ...many("ring", 2)] },
    { glyphs: many("bar", 4) },
    { glyphs: many("bar", 5) },
    { glyphs: many("star", 1) },
    { glyphs: [{ kind: "wild" }] },
  ],
};
