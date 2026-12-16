import type { PipSuit } from "@web-games/two-player-core/kits/card";

/** Colours chosen to read on the paper-white card face. */
export const SUIT_COLOURS: Readonly<Record<PipSuit, string>> = {
  sun: "#D98200",
  moon: "#5B5FC7",
  leaf: "#1E9E6A",
  wave: "#2B7FD9",
};

export interface SuitGlyphProps {
  suit: PipSuit;
  /** Centre of the glyph in the parent's drawing units. */
  x: number;
  y: number;
  /** Width of the glyph's 24 by 24 design box in the parent's units. */
  size: number;
  /** Turn it (degrees), for the second corner mark. */
  rotate?: number;
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The four original suits, each drawn from simple shapes in a 24 by 24 box centred on (x, y). */
export function SuitGlyph({ suit, x, y, size, rotate = 0 }: SuitGlyphProps) {
  const colour = SUIT_COLOURS[suit];
  const scale = size / 24;
  return (
    <g
      class={`card-suit card-suit--${suit}`}
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale}) translate(-12 -12)`}
    >
      {suit === "sun" && (
        <>
          <circle cx={12} cy={12} r={5} fill={colour} />
          {RAYS.map((angle) => (
            <line
              key={angle}
              x1={12}
              y1={3}
              x2={12}
              y2={6}
              stroke={colour}
              stroke-width={2}
              stroke-linecap="round"
              transform={`rotate(${angle} 12 12)`}
            />
          ))}
        </>
      )}
      {suit === "moon" && (
        <path
          d="M11.5 3A9 9 0 1 0 20.5 15A7.5 7.5 0 0 1 11.5 3Z"
          fill={colour}
          stroke={colour}
          stroke-width={0.6}
          stroke-linejoin="round"
        />
      )}
      {suit === "leaf" && (
        <>
          <path d="M12 2C20 6 20 16 12 22C4 16 4 6 12 2Z" fill={colour} />
          <path d="M12 7V19" stroke="#F4F1FA" stroke-width={1.6} stroke-linecap="round" />
        </>
      )}
      {suit === "wave" &&
        [7, 12, 17].map((row) => (
          <path
            key={row}
            d={`M2 ${row}q2.5 -4 5 0t5 0t5 0t5 0`}
            fill="none"
            stroke={colour}
            stroke-width={2.2}
            stroke-linecap="round"
          />
        ))}
    </g>
  );
}
