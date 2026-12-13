import type { GameState } from "./types";

const mix = (value: number): number => {
  let h = value | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

const sequence = (cards: readonly number[], seed: number, extra: number): number => {
  let h = (seed ^ Math.imul(extra + 1, 0x9e3779b1)) | 0;
  for (let i = 0; i < cards.length; i++) h = Math.imul(h ^ ((cards[i] as number) + 1), 0x01000193);
  return mix(h ^ cards.length);
};

export const searchKey = (state: GameState): number => {
  let a = 0;
  let b = 0;
  const tableau = state.tableau;
  for (let i = 0; i < tableau.length; i++) {
    const pile = tableau[i] as readonly number[];
    const down = state.down[i] as number;
    a = (a + sequence(pile, 0x811c9dc5, down)) | 0;
    b = (b + sequence(pile, 0x2545f491, down * 7 + 3)) | 0;
  }
  for (let i = 0; i < state.cells.length; i++) {
    const cell = state.cells[i] as number;
    if (cell >= 0) {
      a = (a + mix(cell + 7919)) | 0;
      b = (b + mix(cell * 31 + 104729)) | 0;
    }
  }
  const foundation = state.foundation;
  let fa = 17;
  let fb = 29;
  for (let i = 0; i < foundation.length; i++) {
    fa = Math.imul(fa ^ ((foundation[i] as number) + 1), 0x01000193);
    fb = Math.imul(fb + (foundation[i] as number) * 131 + 1, 0x85ebca6b);
  }
  const redeals = state.options.variant === "klondike" ? state.options.redeals : null;
  const passes = redeals === null ? 0 : state.passes + 1;
  const sa = sequence(state.stock, 0x1b873593, 5) ^ sequence(state.waste, 0xcc9e2d51, 11);
  const sb = sequence(state.stock, 0x7feb352d, 13) ^ sequence(state.waste, 0x846ca68b, 17);
  const hi = mix(a ^ fa ^ sa ^ Math.imul(passes, 0x27d4eb2f));
  const lo = mix(b ^ fb ^ sb ^ Math.imul(passes, 0x165667b1));
  return hi * 2097152 + (lo >>> 11);
};

const charOf = (card: number): string => String.fromCharCode(card + 256);

const pileKey = (cards: readonly number[], down: number): string =>
  `${String.fromCharCode(down + 48)}${cards.map(charOf).join("")}`;

export const stateKey = (state: GameState): string => {
  const parts: string[] = [state.options.variant];
  state.tableau.forEach((pile, i) => {
    parts.push(pileKey(pile, state.down[i] as number));
  });
  parts.push(`s${state.stock.map(charOf).join("")}`);
  parts.push(`w${state.waste.map(charOf).join("")}`);
  parts.push(`f${state.foundation.join(",")}`);
  parts.push(`c${state.cells.join(",")}`);
  parts.push(`m${state.moves}:${state.score}:${state.passes}`);
  return parts.join("|");
};

export const stateHash = (state: GameState): string => {
  let h = 0x811c9dc5;
  const key = stateKey(state);
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
};
