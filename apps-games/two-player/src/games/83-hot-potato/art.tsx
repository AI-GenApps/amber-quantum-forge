import type { Heat } from "@web-games/two-player-core/games/83-hot-potato";
import { arcPath } from "./layout";

const HEAT_LEVEL: Readonly<Record<Heat, number>> = { warm: 1, hot: 2, flaming: 3 };
export const HEAT_NAMES: Readonly<Record<Heat, string>> = {
  warm: "The potato is warm",
  hot: "The potato is hot",
  flaming: "The potato is on fire",
};

/** The potato: a spotted butter-and-orange ball, a heat gauge of three arcs and flames when hot. */
export function Potato({
  x,
  y,
  scale,
  heat,
  still,
  charred,
}: {
  x: number;
  y: number;
  scale: number;
  heat: Heat;
  still: boolean;
  charred: boolean;
}) {
  const lit = HEAT_LEVEL[heat];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} data-testid="potato" data-heat={heat}>
      <g
        class={`hp-potato hp-potato--${heat}${still ? " hp-potato--still" : ""}${charred ? " hp-potato--charred" : ""}`}
      >
        <circle class="hp-glow" r="50" />
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            class={i < lit ? "hp-gauge hp-gauge--lit" : "hp-gauge"}
            d={arcPath(0, 0, 44, 200 + i * 50, 240 + i * 50)}
          />
        ))}
        {heat === "flaming" && !charred ? (
          <path
            class="hp-flame"
            d="M-14 -22 q-6 -18 4 -30 q2 12 10 14 q4 -14 12 -18 q2 18 -6 34 Z"
          />
        ) : null}
        <ellipse class="hp-potato__body" rx="26" ry="31" transform="rotate(-18)" />
        <circle class="hp-potato__spot" cx="-8" cy="-6" r="3.4" />
        <circle class="hp-potato__spot" cx="9" cy="8" r="3" />
        <circle class="hp-potato__spot" cx="-2" cy="14" r="2.2" />
        <path class="hp-potato__shine" d="M-16 -14 Q-8 -24 2 -22" />
      </g>
    </g>
  );
}

/** One round catcher in a seat colour: a body, a head with a face, and arms up to the potato. */
export function Catcher({
  x,
  y,
  hands,
  flinch,
}: {
  x: number;
  y: number;
  hands: number;
  flinch: boolean;
}) {
  return (
    <g class={flinch ? "hp-catcher hp-catcher--flinch" : "hp-catcher"} data-testid="catcher">
      <line class="hp-arm" x1={x - 24} y1={y - 8} x2={x - 34} y2={hands} />
      <line class="hp-arm" x1={x + 24} y1={y - 8} x2={x + 34} y2={hands} />
      <ellipse class="hp-body" cx={x} cy={y + 12} rx="44" ry="30" />
      <path class="hp-apron" d={`M${x - 24} ${y + 8} h48 l6 30 q-30 12 -60 0 Z`} />
      <path class="hp-pocket" d={`M${x - 13} ${y + 22} h26 v8 q-13 8 -26 0 Z`} />
      <circle class="hp-head" cx={x} cy={y - 14} r="22" />
      <path
        class="hp-hat"
        d={`M${x - 16} ${y - 32} q-12 -2 -8 -13 q4 -9 13 -4 q3 -11 13 -9 q9 1 10 10 q11 -4 13 6 q1 9 -9 10 Z`}
      />
      <circle class="hp-cheek" cx={x - 13} cy={y - 10} r="4" />
      <circle class="hp-cheek" cx={x + 13} cy={y - 10} r="4" />
      <circle class="hp-eye" cx={x - 8} cy={y - 18} r="3.4" />
      <circle class="hp-eye" cx={x + 8} cy={y - 18} r="3.4" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${x + side * 34} ${hands})`}>
          <rect class="hp-cuff" x="-8" y="8" width="16" height="7" rx="3" />
          <rect class="hp-mitt" x="-10" y="-12" width="20" height="22" rx="9" />
          <ellipse class="hp-hand" cx={-side * 11} cy="-1" rx="5" ry="8" />
        </g>
      ))}
      <path class="hp-mouth" d={`M${x - 7} ${y - 6} q7 ${flinch ? -5 : 6} 14 0`} />
    </g>
  );
}

/** A grey puff of smoke over the seat that was holding the potato when it blew. */
export function Smoke({ x, y }: { x: number; y: number }) {
  return (
    <g class="hp-smoke" data-testid="smoke">
      <circle cx={x - 26} cy={y + 6} r="22" />
      <circle cx={x + 6} cy={y - 14} r="30" />
      <circle cx={x + 34} cy={y + 8} r="20" />
      <circle cx={x - 4} cy={y + 12} r="24" />
    </g>
  );
}
/** The kitchen table the players stand at: a checked cloth band over a wooden counter. */
export function Kitchen({ width, top, height }: { width: number; top: number; height: number }) {
  const squares = Array.from({ length: Math.ceil(width / 24) }, (_, i) => i);
  return (
    <g data-testid="kitchen">
      <rect class="hp-counter" x="0" y={top} width={width} height={Math.max(0, height - top)} />
      <rect class="hp-counter__top" x="0" y={top} width={width} height="10" />
      {squares.map((i) => (
        <rect
          key={i}
          class="hp-check"
          x={i * 24}
          y={top + 10 + (i % 2) * 12}
          width="24"
          height="12"
        />
      ))}
    </g>
  );
}
