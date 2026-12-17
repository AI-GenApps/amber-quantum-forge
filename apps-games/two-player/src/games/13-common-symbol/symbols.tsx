import { SYMBOL_NAMES } from "@web-games/two-player-core/games/13-common-symbol";
import type { JSX } from "preact";

const INK = "#14162b";
const PAPER = "#f4f1fa";
const COLOURS = {
  coral: "#ff6b57",
  blue: "#4f9dff",
  teal: "#2ec4b6",
  butter: "#ffd166",
  violet: "#a47bff",
  mint: "#7bd88f",
  pink: "#ff8fb8",
} as const;
type Colour = keyof typeof COLOURS;

const solid = (fill: string) =>
  ({ fill, stroke: INK, "stroke-width": 5, "stroke-linejoin": "round" }) as const;
/** A thin ink detail line inside a shape. */
const detail = (d: string, width = 3) => (
  <path d={d} fill="none" stroke={INK} stroke-width={width} stroke-linecap="round" />
);
/** A line drawn as a thick ink stroke with a narrower coloured stroke on top. */
const line = (d: string, colour: string, width = 9) => (
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d={d} stroke={INK} stroke-width={width + 8} />
    <path d={d} stroke={colour} stroke-width={width} />
  </g>
);

const ring = (cx: number, cy: number, radius: number, points: number, inner: number): string =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? radius : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

/** A gear outline: `teeth` square teeth around a body. */
const cog = (teeth: number): string =>
  Array.from({ length: teeth }, (_, i) => {
    const base = (i * 360) / teeth;
    return [
      [32, base - 13],
      [46, base - 8],
      [46, base + 8],
      [32, base + 13],
    ]
      .map(([r, deg]) => {
        const a = ((deg as number) * Math.PI) / 180 - Math.PI / 2;
        return `${(50 + (r as number) * Math.cos(a)).toFixed(1)},${(50 + (r as number) * Math.sin(a)).toFixed(1)}`;
      })
      .join(" ");
  }).join(" ");

type Draw = (c: string) => JSX.Element;

const ART: Readonly<Record<(typeof SYMBOL_NAMES)[number], { colour: Colour; draw: Draw }>> = {
  sun: {
    colour: "butter",
    draw: (c) => (
      <g>
        <polygon points={ring(50, 50, 46, 8, 28)} {...solid(c)} />
        <circle cx={50} cy={50} r={19} {...solid(COLOURS.coral)} />
      </g>
    ),
  },
  moon: {
    colour: "violet",
    draw: (c) => <path d="M62 8A44 44 0 1 0 92 66A36 36 0 0 1 62 8Z" {...solid(c)} />,
  },
  bolt: {
    colour: "butter",
    draw: (c) => <polygon points="60,4 22,56 46,56 36,96 78,40 54,40" {...solid(c)} />,
  },
  leaf: {
    colour: "mint",
    draw: (c) => (
      <g>
        <path d="M50 94C14 74 10 34 54 8C90 34 86 74 50 94Z" {...solid(c)} />
        {detail("M50 88V34", 3.5)}
      </g>
    ),
  },
  flame: {
    colour: "coral",
    draw: (c) => (
      <g>
        <path
          d="M50 6C58 28 84 40 82 66C80 86 66 94 50 94C34 94 20 86 18 66C18 50 32 44 36 28C44 36 46 22 50 6Z"
          {...solid(c)}
        />
        <path
          d="M50 52C58 62 64 68 62 78C60 86 40 86 38 76C38 66 46 62 50 52Z"
          {...solid(COLOURS.butter)}
        />
      </g>
    ),
  },
  key: {
    colour: "butter",
    draw: (c) => (
      <g>
        <path d="M44 44H92V58H82V70H70V58H44Z" {...solid(c)} />
        <circle cx={26} cy={50} r={21} {...solid(c)} />
        <circle cx={26} cy={50} r={8} {...solid(PAPER)} />
      </g>
    ),
  },
  bell: {
    colour: "butter",
    draw: (c) => (
      <g>
        <path d="M50 8C30 8 26 32 26 50L14 74H86L74 50C74 32 70 8 50 8Z" {...solid(c)} />
        <circle cx={50} cy={84} r={9} {...solid(COLOURS.coral)} />
      </g>
    ),
  },
  gem: {
    colour: "blue",
    draw: (c) => (
      <g>
        <polygon points="26,20 74,20 94,42 50,92 6,42" {...solid(c)} />
        {detail("M6 42H94M26 20L38 42L50 92L62 42L74 20", 3)}
      </g>
    ),
  },
  anchor: {
    colour: "teal",
    draw: (c) => (
      <g>
        <circle cx={50} cy={16} r={9} fill="none" stroke={INK} stroke-width={13} />
        <circle cx={50} cy={16} r={9} fill="none" stroke={c} stroke-width={5} />
        {line("M50 26V88M30 42H70M14 62C16 82 34 90 50 90C66 90 84 82 86 62", c, 9)}
      </g>
    ),
  },
  cloud: {
    colour: "blue",
    draw: (c) => (
      <path d="M26 80C8 80 6 54 28 52C28 30 62 22 70 46C94 42 98 80 76 80Z" {...solid(c)} />
    ),
  },
  crown: {
    colour: "butter",
    draw: (c) => (
      <g>
        <polygon points="10,78 14,28 36,50 50,20 64,50 86,28 90,78" {...solid(c)} />
        <circle cx={50} cy={64} r={6} {...solid(COLOURS.coral)} />
      </g>
    ),
  },
  kite: {
    colour: "pink",
    draw: (c) => (
      <g>
        {detail("M50 78C38 86 62 90 48 98", 3.5)}
        <polygon points="50,4 84,40 50,78 16,40" {...solid(c)} />
        {detail("M50 4V78M16 40H84", 3)}
      </g>
    ),
  },
  fish: {
    colour: "teal",
    draw: (c) => (
      <g>
        <polygon points="68,50 94,26 94,74" {...solid(c)} />
        <ellipse cx={42} cy={50} rx={36} ry={24} {...solid(c)} />
        <circle cx={26} cy={44} r={5} fill={INK} />
      </g>
    ),
  },
  house: {
    colour: "coral",
    draw: (c) => (
      <g>
        <polygon points="14,48 50,14 86,48 86,88 14,88" {...solid(c)} />
        <rect x={42} y={58} width={16} height={30} rx={3} {...solid(COLOURS.butter)} />
      </g>
    ),
  },
  tree: {
    colour: "mint",
    draw: (c) => (
      <g>
        <rect x={43} y={72} width={14} height={22} {...solid(COLOURS.coral)} />
        <polygon points="50,6 84,50 16,50" {...solid(c)} />
        <polygon points="50,28 90,76 10,76" {...solid(c)} />
      </g>
    ),
  },
  teacup: {
    colour: "blue",
    draw: (c) => (
      <g>
        {line("M76 38C98 36 98 66 74 66", c, 7)}
        <path d="M12 34H80V54C80 76 64 88 46 88C28 88 12 76 12 54Z" {...solid(c)} />
        <ellipse cx={46} cy={92} rx={36} ry={5} {...solid(COLOURS.butter)} />
      </g>
    ),
  },
  boot: {
    colour: "coral",
    draw: (c) => (
      <path
        d="M30 8H60V50C60 58 70 60 84 66C94 70 94 88 84 88H26C20 88 18 82 18 76Z"
        {...solid(c)}
      />
    ),
  },
  clock: {
    colour: "violet",
    draw: (c) => (
      <g>
        <circle cx={50} cy={50} r={44} {...solid(c)} />
        <circle cx={50} cy={50} r={32} {...solid(PAPER)} />
        {detail("M50 50V26M50 50L68 60", 6)}
      </g>
    ),
  },
  gear: {
    colour: "teal",
    draw: (c) => (
      <g>
        <polygon points={cog(8)} {...solid(c)} />
        <circle cx={50} cy={50} r={13} {...solid(PAPER)} />
      </g>
    ),
  },
  snowflake: {
    colour: "blue",
    draw: (c) => line("M50 8V92M14 29L86 71M14 71L86 29M38 14L50 26L62 14M38 86L50 74L62 86", c, 8),
  },
  eye: {
    colour: "teal",
    draw: (c) => (
      <g>
        <path d="M4 50C24 14 76 14 96 50C76 86 24 86 4 50Z" {...solid(PAPER)} />
        <circle cx={50} cy={50} r={21} {...solid(c)} />
        <circle cx={50} cy={50} r={9} fill={INK} />
      </g>
    ),
  },
  heart: {
    colour: "coral",
    draw: (c) => (
      <path
        d="M50 92C8 62 4 30 28 18C42 12 50 26 50 30C50 26 58 12 72 18C96 30 92 62 50 92Z"
        {...solid(c)}
      />
    ),
  },
  umbrella: {
    colour: "violet",
    draw: (c) => (
      <g>
        {line("M50 50V80C50 92 36 92 36 82", INK, 5)}
        <path
          d="M6 52C6 26 26 8 50 8C74 8 94 26 94 52C86 44 78 44 72 52C66 44 58 44 50 52C42 44 34 44 28 52C22 44 14 44 6 52Z"
          {...solid(c)}
        />
      </g>
    ),
  },
  rocket: {
    colour: "pink",
    draw: (c) => (
      <g>
        <polygon points="50,98 38,76 62,76" {...solid(COLOURS.butter)} />
        <polygon points="34,50 14,78 36,70" {...solid(COLOURS.blue)} />
        <polygon points="66,50 86,78 64,70" {...solid(COLOURS.blue)} />
        <path d="M50 4C70 22 72 52 66 76H34C28 52 30 22 50 4Z" {...solid(c)} />
        <circle cx={50} cy={40} r={9} {...solid(PAPER)} />
      </g>
    ),
  },
};

export interface SymbolArtProps {
  /** Pool index, 0 to 23. */
  symbol: number;
  /** Pixel size of the square drawing. */
  size: number;
  rotation?: number;
}

export const symbolName = (symbol: number): (typeof SYMBOL_NAMES)[number] => {
  const name = SYMBOL_NAMES[symbol];
  if (!name) throw new RangeError(`no symbol ${symbol}`);
  return name;
};

/** One of the 24 symbols: a bold flat icon with an ink outline, drawn in code. */
export function SymbolArt({ symbol, size, rotation = 0 }: SymbolArtProps) {
  const name = symbolName(symbol);
  const art = ART[name];
  return (
    <svg
      class="cs-art"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      data-symbol={name}
      style={{ transform: `rotate(${rotation.toFixed(1)}deg)` }}
      aria-hidden="true"
    >
      {art.draw(COLOURS[art.colour])}
    </svg>
  );
}
