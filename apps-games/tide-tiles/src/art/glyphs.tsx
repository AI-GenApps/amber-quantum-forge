import type { ComponentChildren } from "preact";

/**
 * Code-drawn tile art: fifteen sea finds from a pebble to the tide pearl, in two tones. Shapes are
 * filled with the tile's ink colour (`currentColor`); details are cut out in the tile colour
 * (`--tt-bg`). Real artwork replaces these through the art slots; these stay as the fallback.
 */
const CUT = "var(--tt-bg, #0B2A3A)";

const cut = { fill: "none", stroke: CUT, "stroke-width": 3.2, "stroke-linecap": "round" } as const;

const polar = (cx: number, cy: number, radius: number, degrees: number): [number, number] => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
};

const pts = (list: ReadonlyArray<readonly [number, number]>): string =>
  list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

const star = (points: number, outer: number, inner: number): string =>
  pts(
    Array.from({ length: points * 2 }, (_, i) =>
      polar(50, 52, i % 2 === 0 ? outer : inner, (i * 180) / points),
    ),
  );

const ribs = (count: number, reach: number): ComponentChildren =>
  Array.from({ length: count }, (_, i) => {
    const angle = -62 + (124 * i) / (count - 1);
    const [x1, y1] = polar(50, 74, 12, angle);
    const [x2, y2] = polar(50, 74, reach, angle);
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} {...cut} />;
  });

const fan = <path d="M16 74 A34 34 0 0 1 84 74 Z" />;

const SPIRAL = "M50 52 a4 4 0 0 1 6 3 a9 9 0 0 1 -12 7 a15 15 0 0 1 -9 -22 a22 22 0 0 1 36 4";

const ANEMONE = Array.from({ length: 9 }, (_, i) => polar(50, 74, 38, -66 + i * 16.5));

const GLYPHS: ReadonlyArray<() => ComponentChildren> = [
  () => (
    <>
      <ellipse cx="50" cy="56" rx="28" ry="20" />
      <path d="M36 50 q7 -7 16 -6" {...cut} />
    </>
  ),
  () => (
    <>
      <ellipse cx="34" cy="62" rx="20" ry="15" />
      <ellipse cx="64" cy="44" rx="20" ry="15" stroke={CUT} stroke-width="3" />
    </>
  ),
  () => (
    <>
      <ellipse cx="30" cy="66" rx="17" ry="13" />
      <ellipse cx="70" cy="66" rx="17" ry="13" stroke={CUT} stroke-width="3" />
      <ellipse cx="50" cy="36" rx="17" ry="13" stroke={CUT} stroke-width="3" />
    </>
  ),
  () => (
    <>
      <circle cx="50" cy="52" r="32" />
      <path d={SPIRAL} {...cut} />
    </>
  ),
  () => (
    <>
      {fan}
      <rect x="30" y="74" width="40" height="9" rx="4" />
      {ribs(5, 29)}
    </>
  ),
  () => (
    <>
      {fan}
      {[0, 1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          cx={polar(50, 74, 34, -60 + i * 30)[0]}
          cy={polar(50, 74, 34, -60 + i * 30)[1]}
          r="9"
        />
      ))}
      <rect x="34" y="74" width="32" height="9" rx="4" />
      {ribs(7, 26)}
    </>
  ),
  () => (
    <>
      <polygon
        points={star(5, 40, 17)}
        stroke="currentColor"
        stroke-width="6"
        stroke-linejoin="round"
      />
      <circle cx="50" cy="52" r="5" fill={CUT} />
    </>
  ),
  () => (
    <>
      <circle cx="50" cy="52" r="34" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx="50"
          cy="38"
          rx="5"
          ry="14"
          transform={`rotate(${a} 50 52)`}
          fill={CUT}
        />
      ))}
      <circle cx="50" cy="52" r="4" fill="currentColor" />
    </>
  ),
  () => (
    <>
      <path d="M20 64 Q18 30 54 30 Q82 32 80 56 Q78 78 52 76 Q34 76 20 64 Z" />
      <path d="M54 30 L72 12 L76 36 Z" />
      <path d="M32 60 Q40 44 58 48 Q68 54 58 64" {...cut} />
      <path d="M38 66 L74 52" {...cut} />
    </>
  ),
  () => (
    <>
      <circle cx="50" cy="52" r="34" />
      <path d={SPIRAL} {...cut} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const [x1, y1] = polar(50, 52, 14, 20 + i * 60);
        const [x2, y2] = polar(50, 52, 30, 20 + i * 60);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} {...cut} />;
      })}
    </>
  ),
  () => (
    <g
      fill="none"
      stroke="currentColor"
      stroke-width="8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M50 88 V46 M50 70 L28 52 M50 62 L74 44 M28 52 V30 M74 44 V22 M50 46 V18" />
      <g fill="currentColor" stroke="none">
        <circle cx="28" cy="28" r="6" />
        <circle cx="74" cy="20" r="6" />
        <circle cx="50" cy="16" r="6" />
      </g>
    </g>
  ),
  () => (
    <>
      {fan}
      <rect x="30" y="74" width="40" height="9" rx="4" />
      <circle cx="50" cy="58" r="13" fill={CUT} />
      <circle cx="50" cy="58" r="8" />
      <circle cx="47" cy="55" r="2.4" fill={CUT} />
    </>
  ),
  () => (
    <g>
      <ellipse cx="50" cy="80" rx="26" ry="9" />
      {ANEMONE.map(([x, y], i) => (
        <g key={i}>
          <line
            x1={50 + (x - 50) * 0.35}
            y1={76 + (y - 74) * 0.35}
            x2={x}
            y2={y}
            stroke="currentColor"
            stroke-width="6"
            stroke-linecap="round"
          />
          <circle cx={x} cy={y} r="4.6" />
        </g>
      ))}
    </g>
  ),
  () => (
    <>
      <path d="M14 74 L14 40 Q26 28 34 48 Q50 10 66 48 Q74 28 86 40 L86 74 Z" />
      <path d="M20 64 q10 -9 20 0 t20 0 t20 0" {...cut} />
      <circle cx="50" cy="30" r="4" />
    </>
  ),
  () => (
    <>
      <circle cx="50" cy="52" r="34" />
      <circle cx="50" cy="52" r="25" {...cut} />
      <circle cx="50" cy="52" r="14" fill={CUT} />
      <circle cx="50" cy="52" r="8" />
      <path
        d="M50 12 V20 M50 84 V92 M10 52 H18 M82 52 H90"
        stroke="currentColor"
        stroke-width="5"
        stroke-linecap="round"
      />
    </>
  ),
];

export const GLYPH_COUNT = GLYPHS.length;

export interface GlyphProps {
  readonly tier: number;
  readonly class?: string;
}

/** The code-drawn art for one tier (1 to 15). Decorative: the tile carries the accessible name. */
export function Glyph({ tier, class: className }: GlyphProps) {
  const draw = GLYPHS[Math.min(Math.max(tier, 1), GLYPH_COUNT) - 1];
  return (
    <svg
      class={className ?? "tt-glyph"}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      {draw?.()}
    </svg>
  );
}
