import type { SymbolName } from "@web-games/two-player-core/games/35-pair-flip";
import { SYMBOLS } from "@web-games/two-player-core/games/35-pair-flip";
import type { ComponentChildren } from "preact";

/** Each symbol has one fixed colour, so a pair is known by shape and by colour. */
export const SYMBOL_COLOUR: Readonly<Record<SymbolName, string>> = {
  anchor: "#2F6FDB",
  bell: "#E39A00",
  key: "#7B4FD8",
  leaf: "#2E9E5B",
  drop: "#0FA3C2",
  gem: "#D93C8A",
  bolt: "#E8590C",
  kite: "#8A9A00",
  moon: "#4A4F7A",
  sail: "#D6402F",
};

/** Plain-language names for labels. */
export const SYMBOL_LABEL: Readonly<Record<SymbolName, string>> = {
  anchor: "anchor",
  bell: "bell",
  key: "key",
  leaf: "leaf",
  drop: "drop",
  gem: "gem",
  bolt: "bolt",
  kite: "kite",
  moon: "moon",
  sail: "sail",
};

/** Drawing units of one symbol: a 48 by 48 box. Shapes are our own, built from simple paths. */
const SHAPES: Readonly<Record<SymbolName, (colour: string) => ComponentChildren>> = {
  anchor: (c) => (
    <g fill="none" stroke={c} stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="24" cy="9" r="4.5" />
      <path d="M24 14v26M15 21h18M8 29q2 11 16 11t16-11M8 29l-3 5M40 29l3 5" />
    </g>
  ),
  bell: (c) => (
    <g fill={c} stroke={c} stroke-width="2" stroke-linejoin="round">
      <path d="M13 34V24a11 11 0 0 1 22 0v10l5 5H8z" />
      <circle cx="24" cy="43" r="3.4" />
      <circle cx="24" cy="8" r="2.6" />
    </g>
  ),
  key: (c) => (
    <g fill="none" stroke={c} stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="16" cy="16" r="8" />
      <path d="M22 22l18 18M32 32l5-5M38 38l4-4" />
    </g>
  ),
  leaf: (c) => (
    <g stroke={c} stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 39C8 19 21 8 41 8c0 20-11 32-32 31z" fill={c} stroke-width="2" />
      <path d="M9 39L29 19" fill="none" stroke="#F4F1FA" stroke-width="2.4" />
    </g>
  ),
  drop: (c) => (
    <g>
      <path d="M24 5C24 5 38 21 38 30a14 14 0 0 1-28 0C10 21 24 5 24 5z" fill={c} />
      <path
        d="M17 31a7 7 0 0 0 6 7"
        fill="none"
        stroke="#F4F1FA"
        stroke-width="2.6"
        stroke-linecap="round"
      />
    </g>
  ),
  gem: (c) => (
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M13 9h22l8 11-19 22L5 20z" fill={c} stroke={c} stroke-width="2" />
      <path
        d="M5 20h38M17 20l7 22 7-22M13 9l4 11M35 9l-4 11"
        fill="none"
        stroke="#F4F1FA"
        stroke-width="1.8"
      />
    </g>
  ),
  bolt: (c) => (
    <path
      d="M28 3L9 28h12l-4 17 22-27H26z"
      fill={c}
      stroke={c}
      stroke-width="2"
      stroke-linejoin="round"
    />
  ),
  kite: (c) => (
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="M24 3l16 18-16 20L8 21z" fill={c} stroke={c} stroke-width="2" />
      <path d="M24 3v38M8 21h32" fill="none" stroke="#F4F1FA" stroke-width="1.8" />
      <path d="M24 41q-5 3-3 6M24 41q5 3 3 6" fill="none" stroke={c} stroke-width="2.2" />
    </g>
  ),
  moon: (c) => (
    <path
      d="M31 5A19 19 0 1 0 43 32 15 15 0 0 1 31 5z"
      fill={c}
      stroke={c}
      stroke-width="2"
      stroke-linejoin="round"
    />
  ),
  sail: (c) => (
    <g fill={c} stroke={c} stroke-width="2" stroke-linejoin="round">
      <path d="M25 5l14 27H25z" />
      <path d="M21 12L9 32h12z" opacity="0.7" />
      <path d="M5 36h38l-6 9H11z" />
    </g>
  ),
};

/** One symbol, drawn upright in its own colour. `index` is the number stored on a card. */
export function SymbolMark({
  index,
  x,
  y,
  size,
}: {
  index: number;
  x: number;
  y: number;
  size: number;
}) {
  const name = SYMBOLS[index];
  if (!name) throw new Error(`35-pair-flip: no symbol for index ${index}`);
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 48})`} data-symbol={name}>
      {SHAPES[name](SYMBOL_COLOUR[name])}
    </g>
  );
}

export const symbolName = (index: number): SymbolName => {
  const name = SYMBOLS[index];
  if (!name) throw new Error(`35-pair-flip: no symbol for index ${index}`);
  return name;
};
