import { RINK_HEIGHT, RINK_WIDTH } from "@web-games/two-player-core/games/115-ice-waddle";
import { STAGE } from "./rink";

const STREAKS = [-60, -20, 20, 60, 100, 140, 180].map((n) => n);
const SCRATCHES = [
  [14, 22, 20, 19],
  [78, 38, 86, 41],
  [22, 118, 30, 115],
  [70, 128, 77, 133],
  [60, 58, 66, 55],
  [32, 90, 39, 94],
];

/** The rink: a frozen shore around pale blue ice with diagonal streaks, tiny scratches and a lip. */
export function Rink({ id }: { id: string }) {
  return (
    <g class="iw-rink" data-testid="iw-rink">
      <rect class="iw-shore" x={STAGE.x} y={STAGE.y} width={STAGE.width} height={STAGE.height} />
      <rect
        class="iw-lip"
        x="-1.4"
        y="-1.4"
        width={RINK_WIDTH + 2.8}
        height={RINK_HEIGHT + 2.8}
        rx="8"
      />
      <clipPath id={id}>
        <rect x="0" y="0" width={RINK_WIDTH} height={RINK_HEIGHT} rx="7" />
      </clipPath>
      <rect class="iw-ice" x="0" y="0" width={RINK_WIDTH} height={RINK_HEIGHT} rx="7" />
      <g clip-path={`url(#${id})`}>
        {STREAKS.map((x) => (
          <path key={x} class="iw-streak" d={`M${x} ${RINK_HEIGHT + 10} L${x + 110} -10`} />
        ))}
        {SCRATCHES.map(([a, b, c, d]) => (
          <path key={`${a}:${b}`} class="iw-scratch" d={`M${a} ${b} L${c} ${d}`} />
        ))}
      </g>
    </g>
  );
}

/** The hole: a deep slate-blue pit with a lighter lip and a crescent of shading on its upper edge. */
export function Hole({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g class="iw-hole" data-testid="iw-hole" transform={`translate(${x} ${y})`}>
      <circle class="iw-hole__lip" r={r + 2.2} />
      <circle class="iw-hole__pit" r={r} />
      <circle class="iw-hole__deep" cx="1.6" cy="2" r={r * 0.78} />
      <path
        class="iw-hole__crescent"
        d={`M${-r * 0.78} ${-r * 0.3} A${r * 0.82} ${r * 0.82} 0 0 1 ${r * 0.28} ${-r * 0.78}`}
      />
    </g>
  );
}

/** A small fish with a round eye, resting on the ice. */
export function Fish({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g
      class="iw-fish"
      data-testid="iw-fish"
      transform={`translate(${x} ${y}) rotate(-18) scale(1.4)`}
    >
      <ellipse class="iw-fish__shadow" cx="0.4" cy="1.4" rx="3.3" ry="1.7" />
      <path class="iw-fish__tail" d="M2.4 0 L5 -1.9 L5 1.9 Z" style={{ fill: colour }} />
      <ellipse class="iw-fish__body" rx="3.1" ry="1.8" style={{ fill: colour }} />
      <path class="iw-fish__fin" d="M-0.4 -1.6 Q0.6 -3 1.6 -1.4" />
      <circle class="iw-fish__eye" cx="-1.5" cy="-0.3" r="0.7" />
    </g>
  );
}

interface BirdProps {
  x: number;
  y: number;
  colour: string;
  dark: string;
  heading: number;
  mode: "walk" | "slide" | "stand" | "sunk";
  /** 0 to 1 while a fallen bird spins down the hole. */
  sink: number;
  immune: boolean;
  step: number;
  testId: string;
  own: boolean;
}

/** A plump round bird from above: woolly scarf, short orange feet and a tiny beak. */
export function Bird({
  x,
  y,
  colour,
  dark,
  heading,
  mode,
  sink,
  immune,
  step,
  testId,
  own,
}: BirdProps) {
  const scale = mode === "sunk" ? 1 - sink : 1;
  const spin = mode === "sunk" ? sink * 300 : 0;
  const lean = mode === "slide" ? 1.1 : 0;
  const flip = step % 14 < 7 ? 1 : -1;
  const feet = mode === "walk" ? 0.9 * flip : 0;
  return (
    <g
      class={`iw-bird iw-bird--${mode}${own ? " iw-bird--own" : ""}`}
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      data-mode={mode}
      transform={`translate(${x} ${y}) rotate(${heading + spin}) scale(${scale * 1.2})`}
    >
      <ellipse class="iw-bird__shadow" cx="1" cy="1.6" rx="5.2" ry="5.6" />
      {immune ? <circle class="iw-bird__immune" data-testid="iw-immune" r="8.2" /> : null}
      {mode !== "slide" ? (
        <g class="iw-bird__feet">
          <ellipse cx={-1.8} cy={4.6 + feet} rx="1.2" ry="0.8" />
          <ellipse cx={1.8} cy={4.6 - feet} rx="1.2" ry="0.8" />
        </g>
      ) : null}
      <g transform={`translate(0 ${lean})`}>
        <ellipse class="iw-bird__body" rx="4.6" ry="5" style={{ fill: colour, stroke: dark }} />
        <ellipse
          class="iw-bird__wing"
          cx="-3.6"
          cy="0.8"
          rx="1.3"
          ry="2.8"
          style={{ fill: dark }}
        />
        <ellipse class="iw-bird__wing" cx="3.6" cy="0.8" rx="1.3" ry="2.8" style={{ fill: dark }} />
        <circle class="iw-bird__head" cy="-2.8" r="2.7" style={{ fill: colour, stroke: dark }} />
        <path class="iw-bird__scarf" d="M-3.6 -0.8 Q0 1 3.6 -0.8" />
        <path class="iw-bird__scarf-tail" d="M2 -0.2 L3 3.4" />
        <path class="iw-bird__beak" d="M-0.9 -5.4 L0 -7 L0.9 -5.4 Z" />
        <circle class="iw-bird__eye" cx="-1.1" cy="-3.4" r="0.55" />
        <circle class="iw-bird__eye" cx="1.1" cy="-3.4" r="0.55" />
      </g>
    </g>
  );
}

/** A few puffs of snow kicked up behind a walking bird, alternating with the step. */
export function Flurry({ x, y, step }: { x: number; y: number; step: number }) {
  const phase = step % 12;
  return (
    <g class="iw-flurry" data-testid="iw-flurry" transform={`translate(${x} ${y})`}>
      {[0, 1, 2].map((n) => (
        <circle
          key={n}
          class="iw-flurry__puff"
          cx={(n - 1) * 3.4 + (phase < 6 ? 0.6 : -0.6)}
          cy={4 + n * 0.8 + (phase % 6) * 0.25}
          r={1 + (n === 1 ? 0.3 : 0)}
        />
      ))}
    </g>
  );
}
