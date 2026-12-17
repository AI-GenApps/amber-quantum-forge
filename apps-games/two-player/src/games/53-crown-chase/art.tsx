import type { Obstacle } from "@web-games/two-player-core/games/53-crown-chase";
import { YARD_H, YARD_W } from "@web-games/two-player-core/games/53-crown-chase";
import { SEAT_COLOUR, SEAT_DARK } from "./frame";

const STRIPES = [0, 1, 2, 3, 4, 5, 6, 7];
const BLADES: readonly (readonly [number, number])[] = [
  [12, 22],
  [86, 14],
  [30, 52],
  [74, 60],
  [18, 100],
  [88, 96],
  [40, 118],
  [66, 144],
  [10, 146],
  [92, 128],
];

/** The lawn, drawn once per seat: mown stripes, a pale mid line, grass tufts and a hedge border. */
export function Lawn({ vw, vh }: { vw: number; vh: number }) {
  const x0 = -(vw - YARD_W) / 2;
  const y0 = -(vh - YARD_H) / 2;
  return (
    <g data-testid="crown-lawn">
      <rect x={x0} y={y0} width={vw} height={vh} fill="#2f6f46" />
      <rect x={0} y={0} width={YARD_W} height={YARD_H} rx={3} fill="#5DBB63" />
      {STRIPES.filter((n) => n % 2 === 0).map((n) => (
        <rect key={n} x={0} y={n * 20} width={YARD_W} height={20} fill="#6BC871" />
      ))}
      <rect x={0} y={77} width={YARD_W} height={6} fill="#A6DFA0" opacity={0.55} />
      <circle cx={50} cy={80} r={6.4} fill="#C9C3B2" stroke="#8D876F" stroke-width={0.6} />
      <circle cx={50} cy={80} r={4.2} fill="#DAD5C5" />
      {BLADES.map(([x, y]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y}l-1 -2.4m1 2.4l0 -3m0 3l1 -2.4`}
          stroke="#2F8F4E"
          stroke-width={0.7}
          stroke-linecap="round"
          fill="none"
        />
      ))}
      <rect
        x={0}
        y={0}
        width={YARD_W}
        height={YARD_H}
        rx={3}
        fill="none"
        stroke="#1F6B42"
        stroke-width={2.4}
      />
    </g>
  );
}

/** A round bush (radius `size`) with a darker underside, or a wooden box (half side `size`). */
export function Block({ o }: { o: Obstacle }) {
  if (o.kind === "bush") {
    return (
      <g data-testid="crown-bush" data-x={o.x.toFixed(1)} data-y={o.y.toFixed(1)}>
        <circle cx={o.x} cy={o.y + o.size * 0.16} r={o.size} fill="#1F6B42" />
        <circle cx={o.x} cy={o.y} r={o.size} fill="#2E8B57" />
        <circle
          cx={o.x - o.size * 0.3}
          cy={o.y - o.size * 0.34}
          r={o.size * 0.42}
          fill="#4FB070"
          opacity={0.8}
        />
        <circle cx={o.x + o.size * 0.35} cy={o.y + o.size * 0.1} r={o.size * 0.18} fill="#E8627A" />
      </g>
    );
  }
  const s = o.size;
  return (
    <g data-testid="crown-box" data-x={o.x.toFixed(1)} data-y={o.y.toFixed(1)}>
      <rect x={o.x - s} y={o.y - s + 1} width={2 * s} height={2 * s} rx={1} fill="#8A5A2B" />
      <rect x={o.x - s} y={o.y - s} width={2 * s} height={2 * s} rx={1} fill="#C98A4B" />
      <path
        d={`M${o.x - s} ${o.y}h${2 * s}M${o.x} ${o.y - s}v${2 * s}`}
        stroke="#A06A33"
        stroke-width={0.9}
      />
      <rect
        x={o.x - s}
        y={o.y - s}
        width={2 * s}
        height={2 * s}
        rx={1}
        fill="none"
        stroke="#6E4520"
        stroke-width={0.7}
      />
    </g>
  );
}

/** A gold five-pointed crown about 6 units wide, centred on (0, 0). */
export function CrownArt({ bob, testId }: { bob: boolean; testId: string }) {
  return (
    <g class={bob ? "crown__bob" : undefined} data-testid={testId}>
      <path
        d="M-3.4 2.2L-3.8 -2.4L-1.9 -0.4L0 -3.2L1.9 -0.4L3.8 -2.4L3.4 2.2Z"
        fill="#FFC83D"
        stroke="#9A6B00"
        stroke-width={0.6}
        stroke-linejoin="round"
      />
      <circle cx={0} cy={0.6} r={0.75} fill="#E8627A" />
      <circle cx={-2} cy={1} r={0.5} fill="#FFF3B0" />
      <circle cx={2} cy={1} r={0.5} fill="#FFF3B0" />
    </g>
  );
}

export interface RunnerProps {
  seat: "p1" | "p2";
  x: number;
  y: number;
  /** Degrees to turn the runner so its mitts lead. */
  heading: number;
  immune: boolean;
  locked: boolean;
  testId: string;
  /** Length 0 to 1 of the heading arrow; 0 hides it. */
  arrow: number;
}

/** A round-headed runner seen from above in its seat colour, with two mitts, a shadow and rings. */
export function Runner({ seat, x, y, heading, immune, locked, testId, arrow }: RunnerProps) {
  const colour = SEAT_COLOUR[seat];
  const dark = SEAT_DARK[seat];
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-immune={immune ? "true" : "false"}
      data-locked={locked ? "true" : "false"}
      transform={`translate(${x} ${y})`}
    >
      <ellipse cx={0.6} cy={1.6} rx={4.6} ry={3.6} fill="#1F6B42" opacity={0.45} />
      <g transform={`rotate(${heading})`}>
        {arrow > 0 ? (
          <path
            d={`M0 -5.4v${-6 * arrow}m-1.6 ${2 * arrow}l1.6 ${-2 * arrow}l1.6 ${2 * arrow}`}
            stroke="#F4F1FA"
            stroke-width={0.7}
            stroke-linecap="round"
            stroke-linejoin="round"
            fill="none"
            opacity={0.85}
          />
        ) : null}
        <circle cx={-3.9} cy={-1.7} r={1.45} fill="#FFE2B8" stroke={dark} stroke-width={0.5} />
        <circle cx={3.9} cy={-1.7} r={1.45} fill="#FFE2B8" stroke={dark} stroke-width={0.5} />
        <circle r={4} fill={colour} stroke={dark} stroke-width={0.7} />
        <circle cy={0.3} r={2.5} fill="#FFE2B8" />
        <circle cx={-0.95} cy={-0.9} r={0.38} fill="#14162B" />
        <circle cx={0.95} cy={-0.9} r={0.38} fill="#14162B" />
      </g>
      {immune ? (
        <circle r={7} fill="none" stroke="#FFFFFF" stroke-width={0.9} data-ring="immune" />
      ) : null}
      {locked && !immune ? (
        <circle
          r={7}
          fill="none"
          stroke="#E8E4F5"
          stroke-width={0.7}
          stroke-dasharray="1.6 1.6"
          opacity={0.8}
          data-ring="locked"
        />
      ) : null}
    </g>
  );
}
