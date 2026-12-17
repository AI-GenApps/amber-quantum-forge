import { LANE_W } from "@web-games/two-player-core/games/54-fish-dash";
import { LANE_H, ROW_HALF, SEAT_COLOUR, SEAT_DARK } from "./frame";

const BUBBLES: readonly (readonly [number, number, number])[] = [
  [12, 8, 1.2],
  [30, 34, 0.9],
  [47, 70, 1.5],
  [64, 20, 0.8],
  [78, 96, 1.3],
  [90, 52, 1],
  [22, 118, 1.1],
  [56, 130, 0.9],
];

const mod = (n: number, m: number): number => ((n % m) + m) % m;

export interface WaterProps {
  vw: number;
  vh: number;
  distance: number;
  tick: number;
  still: boolean;
}

/** Lavender-blue water: a light shaft, sand ripples that scroll with the swim and rising bubbles. */
export function Water({ vw, vh, distance, tick, still }: WaterProps) {
  const x0 = -(vw - LANE_W) / 2;
  const y0 = -(vh - LANE_H) / 2;
  const slide = still ? 0 : distance;
  const rise = still ? 0 : tick * 0.35;
  return (
    <g data-testid="fish-water">
      <rect x={x0} y={y0} width={vw} height={vh} fill="#4A4F9E" />
      <rect x={0} y={0} width={LANE_W} height={LANE_H} fill="#8E97E6" />
      <polygon points="14,0 40,0 78,140 40,140" fill="#C9CEFA" opacity={0.18} />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <path
          key={n}
          d={`M0 ${mod(n * 28 + slide, LANE_H + 28) - 14}q25 -3 50 0t50 0`}
          fill="none"
          stroke="#B4BBF5"
          stroke-width={0.8}
          opacity={0.55}
        />
      ))}
      {BUBBLES.map(([x, y, r]) => (
        <circle
          key={`${x}-${y}`}
          cx={x + Math.sin((y + rise) * 0.2) * 1.2}
          cy={mod(y + slide * 0.6 - rise, LANE_H)}
          r={r}
          fill="none"
          stroke="#E4E7FF"
          stroke-width={0.5}
          opacity={0.8}
        />
      ))}
      <rect
        x={0}
        y={0}
        width={LANE_W}
        height={LANE_H}
        fill="none"
        stroke="#2F3480"
        stroke-width={1.6}
      />
    </g>
  );
}

const ROSE = { fill: "#D98598", dark: "#A8546A" } as const;
const TEAL = { fill: "#3FB5A6", dark: "#23796F" } as const;

export interface CoralRowProps {
  /** Screen y of the row's centre in lane units. */
  y: number;
  blocks: readonly { x0: number; x1: number }[];
  id: number;
}

/** One row of coral: each block is exactly the 8-thick box the core tests, with polyps drawn inside it. */
export function CoralRow({ y, blocks, id }: CoralRowProps) {
  return (
    <g data-testid="fish-coral-row" data-row={id} data-y={y.toFixed(1)}>
      {blocks.map((b, i) => {
        const tone = (id + i) % 2 === 0 ? ROSE : TEAL;
        const w = b.x1 - b.x0;
        const fingers = Math.max(2, Math.round(w / 6));
        return (
          <g key={`${b.x0}-${b.x1}`} data-testid="fish-coral">
            <rect
              x={b.x0}
              y={y - ROW_HALF}
              width={w}
              height={2 * ROW_HALF}
              rx={2.4}
              fill={tone.fill}
              stroke={tone.dark}
              stroke-width={0.6}
            />
            {Array.from({ length: fingers }, (_, k) => (
              <circle
                key={k}
                cx={b.x0 + ((k + 0.5) * w) / fingers}
                cy={y - 1.4 + (k % 2) * 2.4}
                r={0.9}
                fill={tone.dark}
                opacity={0.7}
              />
            ))}
            <path
              d={`M${b.x0 + 2} ${y - ROW_HALF + 1}h${w - 4}`}
              stroke="#FFFFFF"
              stroke-width={0.7}
              stroke-linecap="round"
              opacity={0.35}
            />
          </g>
        );
      })}
    </g>
  );
}

export interface FishProps {
  seat: "p1" | "p2";
  x: number;
  y: number;
  stunned: boolean;
  /** Tail wag phase in steps; 0 holds the tail still. */
  wag: number;
  testId: string;
}

/** A small round-tailed fish swimming up, in the seat colour with a bright eye. */
export function FishArt({ seat, x, y, stunned, wag, testId }: FishProps) {
  const colour = SEAT_COLOUR[seat];
  const dark = SEAT_DARK[seat];
  const sway = Math.sin(wag * 0.3) * 12;
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-stunned={stunned ? "true" : "false"}
      transform={`translate(${x} ${y})`}
    >
      <g transform={`rotate(${stunned ? 18 : 0})`}>
        <g transform={`translate(0 3.4) rotate(${sway})`}>
          <path d="M0 0C-4.2 3.4 -4.2 7.2 0 6.2C4.2 7.2 4.2 3.4 0 0Z" fill={dark} />
        </g>
        <path d="M-3.2 0.6L-6 2.4L-3.6 -1.6Z" fill={dark} />
        <path d="M3.2 0.6L6 2.4L3.6 -1.6Z" fill={dark} />
        <ellipse rx={3.7} ry={4.6} fill={colour} stroke={dark} stroke-width={0.6} />
        <path d="M-2 1.6q2 1.6 4 0" stroke="#FFFFFF" stroke-width={0.6} fill="none" opacity={0.6} />
        <circle cx={1.6} cy={-1.8} r={1.25} fill="#FFFFFF" />
        <circle cx={1.8} cy={-1.9} r={0.6} fill="#14162B" />
        <circle cx={-1.7} cy={-1.8} r={1.25} fill="#FFFFFF" />
        <circle cx={-1.5} cy={-1.9} r={0.6} fill="#14162B" />
      </g>
      {stunned ? (
        <g fill="none" stroke="#FFD166" stroke-width={0.6} stroke-linecap="round">
          <path d="M-6 -6l1.4 1.4m0 -1.4l-1.4 1.4" />
          <path d="M5 -7l1.4 1.4m0 -1.4l-1.4 1.4" />
        </g>
      ) : null}
    </g>
  );
}

const EELS = 5;
const EEL_W = LANE_W / EELS;

export interface WallProps {
  /** Screen y of the wall's leading edge, in lane units. */
  y: number;
  tick: number;
  still: boolean;
  bottom: number;
}

/** The wall of chasers: five long eels side by side, each with a row of triangular teeth on its front. */
export function ChaserWall({ y, tick, still, bottom }: WallProps) {
  const length = Math.max(0, bottom - y) + 30;
  return (
    <g data-testid="fish-wall" data-y={y.toFixed(1)}>
      {Array.from({ length: EELS }, (_, i) => {
        const left = i * EEL_W;
        const lunge = still ? 0 : Math.sin(tick * 0.16 + i * 1.7) * 1.6;
        const top = y + lunge;
        const tone = i % 2 === 0 ? "#3B2A66" : "#4A3380";
        return (
          <g key={left}>
            <rect x={left} y={top} width={EEL_W} height={length} fill={tone} />
            <rect
              x={left + 1.2}
              y={top + 6}
              width={EEL_W - 2.4}
              height={length}
              fill="#5B45A0"
              opacity={0.5}
            />
            <path
              d={`M${left} ${top}${[0, 1, 2, 3]
                .map(() => `l${EEL_W / 8} -4.2l${EEL_W / 8} 4.2`)
                .join("")}`}
              fill="#F4F1FA"
              stroke="#14162B"
              stroke-width={0.4}
              stroke-linejoin="round"
            />
            <circle cx={left + EEL_W / 2} cy={top + 6.4} r={1.9} fill="#FFD166" />
            <circle cx={left + EEL_W / 2 + 0.3} cy={top + 6.4} r={0.8} fill="#14162B" />
            <path
              d={`M${left + 2} ${top + 13}q${EEL_W / 2 - 2} 5 ${EEL_W - 4} 0`}
              stroke="#8D78D6"
              stroke-width={0.6}
              fill="none"
            />
          </g>
        );
      })}
    </g>
  );
}
