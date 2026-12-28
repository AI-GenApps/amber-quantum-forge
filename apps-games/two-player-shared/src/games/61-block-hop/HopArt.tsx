import { BLOCK_H, type Placed, STAGE } from "./tower";

export const CX = STAGE.width / 2;
const VIOLET = ["#7B5CD6", "#6A4CC0", "#8B6DE0"] as const;

/** A peach evening sky with a low sun and two soft clouds. Fills the whole region, not just the stage. */
export function Backdrop({ seat }: { seat: string }) {
  const id = `bh-sky-${seat}`;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFE3C2" />
          <stop offset="0.6" stop-color="#FFB57E" />
          <stop offset="1" stop-color="#F28B5E" />
        </linearGradient>
      </defs>
      <rect class="bh-sky" x="-300" y="-300" width="1040" height="980" fill={`url(#${id})`} />
      <circle class="bh-sun" cx="340" cy="150" r="34" />
      <g class="bh-cloud">
        <ellipse cx="86" cy="64" rx="38" ry="14" />
        <ellipse cx="112" cy="54" rx="26" ry="14" />
        <ellipse cx="64" cy="58" rx="22" ry="11" />
      </g>
      <g class="bh-cloud bh-cloud--far">
        <ellipse cx="330" cy="46" rx="30" ry="10" />
        <ellipse cx="348" cy="40" rx="18" ry="10" />
      </g>
    </g>
  );
}

export interface BlockProps {
  /** Centre in pt from the middle of the range. */
  piece: Placed;
  /** Top edge in stage units. */
  y: number;
  /** Which violet shade (stacked blocks alternate). */
  shade: number;
  stripe: string;
  testId?: string | undefined;
  ghost?: boolean;
}

/** One violet block with a seat-colour stripe along its top. */
export function Block({ piece, y, shade, stripe, testId, ghost = false }: BlockProps) {
  const left = CX + piece.x - piece.w / 2;
  return (
    <g class={`bh-block${ghost ? " bh-block--ghost" : ""}`} data-testid={testId}>
      <rect
        class="bh-block__body"
        x={left}
        y={y}
        width={piece.w}
        height={BLOCK_H}
        rx="5"
        fill={VIOLET[shade % VIOLET.length]}
      />
      <rect
        class="bh-block__stripe"
        x={left + 4}
        y={y + 4}
        width={Math.max(0, piece.w - 8)}
        height="5"
        rx="2.5"
        fill={stripe}
      />
      <rect class="bh-block__rivet" x={left + 8} y={y + 15} width="5" height="5" rx="2.5" />
      <rect
        class="bh-block__rivet"
        x={left + piece.w - 13}
        y={y + 15}
        width="5"
        height="5"
        rx="2.5"
      />
    </g>
  );
}

/** The sturdy terracotta base the tower starts on, running off the bottom of the stage. */
export function TowerBase({ y, width }: { y: number; width: number }) {
  const left = CX - width / 2;
  return (
    <g class="bh-base" data-testid="hop-base">
      <rect
        class="bh-base__body"
        x={left}
        y={y}
        width={width}
        height={STAGE.height + 200 - y}
        rx="6"
      />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
        <line
          key={row}
          class="bh-base__course"
          x1={left + 4}
          x2={left + width - 4}
          y1={y + 22 + row * 26}
          y2={y + 22 + row * 26}
        />
      ))}
    </g>
  );
}

export interface HeroProps {
  x: number;
  /** Feet position in stage units. */
  y: number;
  dizzy: boolean;
  hopping: boolean;
}

/** The hopper: a round butter-coloured bird with a tiny coral comb, short wings and a small beak. */
export function Hero({ x, y, dizzy, hopping }: HeroProps) {
  const lean = hopping ? -6 : 0;
  return (
    <g
      class="bh-hero"
      data-testid="hop-hero"
      data-dizzy={dizzy ? "true" : "false"}
      transform={`translate(${x} ${y}) rotate(${lean})`}
    >
      <ellipse class="bh-hero__shadow" cx="0" cy="1" rx="14" ry="3.5" />
      <path class="bh-hero__foot" d="M-6 -2 L-6 2 M6 -2 L6 2 M-9 2 L-3 2 M3 2 L9 2" />
      <circle class="bh-hero__body" cx="0" cy="-15" r="15" />
      <ellipse
        class="bh-hero__wing"
        cx="-14"
        cy="-13"
        rx="5"
        ry="8"
        transform={hopping ? "rotate(-30 -14 -13)" : undefined}
      />
      <ellipse
        class="bh-hero__wing"
        cx="14"
        cy="-13"
        rx="5"
        ry="8"
        transform={hopping ? "rotate(30 14 -13)" : undefined}
      />
      <circle class="bh-hero__comb" cx="-4" cy="-31" r="3.4" />
      <circle class="bh-hero__comb" cx="1" cy="-33" r="3.8" />
      <circle class="bh-hero__comb" cx="6" cy="-30" r="3.2" />
      {dizzy ? (
        <path class="bh-hero__eye-x" d="M-8 -20 l4 4 m0 -4 l-4 4 M4 -20 l4 4 m0 -4 l-4 4" />
      ) : (
        <>
          <circle class="bh-hero__eye" cx="-5" cy="-18" r="2.2" />
          <circle class="bh-hero__eye" cx="5" cy="-18" r="2.2" />
        </>
      )}
      <path class="bh-hero__beak" d="M-3 -13 L3 -13 L0 -8 Z" />
    </g>
  );
}

/** A small ring of dust where a block landed or a tower fell. */
export function Dust({ x, y, since }: { x: number; y: number; since: number }) {
  const grow = Math.min(1, since / 20);
  const spread = 10 + 26 * grow;
  return (
    <g class="bh-dust" data-testid="hop-dust" opacity={1 - grow}>
      <circle cx={x - spread} cy={y - 4 - 6 * grow} r={5 + 3 * grow} />
      <circle cx={x + spread} cy={y - 4 - 6 * grow} r={5 + 3 * grow} />
      <circle cx={x - spread / 2} cy={y - 10 * grow} r={4 + 2 * grow} />
      <circle cx={x + spread / 2} cy={y - 10 * grow} r={4 + 2 * grow} />
    </g>
  );
}

/** Eight butter points around a perfect landing. */
export function StarBurst({ x, y, since }: { x: number; y: number; since: number }) {
  const t = Math.min(1, since / 24);
  const spokes = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  return (
    <g class="bh-burst" data-testid="hop-burst" opacity={1 - t}>
      {spokes.map((angle) => (
        <path
          key={angle}
          class="bh-burst__ray"
          d={`M${x + Math.cos(angle) * (14 + 14 * t)} ${y + Math.sin(angle) * (14 + 14 * t)} L${x + Math.cos(angle) * (26 + 26 * t)} ${y + Math.sin(angle) * (26 + 26 * t)}`}
        />
      ))}
    </g>
  );
}
