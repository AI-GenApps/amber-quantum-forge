import { FROG_R, MEADOW_H, MEADOW_W } from "@web-games/two-player-core/games/51-frog-flies";
import { type Frame, SEAT_BELLY, SEAT_COLOUR, SEAT_DARK } from "./frame";

const TUFTS: readonly (readonly [number, number])[] = [
  [14, 34],
  [82, 28],
  [26, 62],
  [70, 58],
  [12, 90],
  [88, 96],
  [40, 112],
  [64, 128],
  [20, 128],
  [50, 48],
];

/** The meadow drawn once per seat: pale grass stripes, darker tufts and a pond margin at each edge. */
export function Meadow({ frame }: { frame: Frame }) {
  const { x0, y0, vw, vh } = frame;
  return (
    <g data-testid="ff-meadow">
      <rect x={x0} y={y0} width={vw} height={vh} fill="#2d6a4f" />
      <rect x={0} y={0} width={MEADOW_W} height={MEADOW_H} rx={3} fill="#9AD66E" />
      {[0, 2, 4, 6, 8].map((n) => (
        <rect key={n} x={0} y={n * 16 + 8} width={MEADOW_W} height={16} fill="#A9E07C" />
      ))}
      <rect x={0} y={0} width={MEADOW_W} height={17} rx={3} fill="#3E9C9A" />
      <rect x={0} y={143} width={MEADOW_W} height={17} rx={3} fill="#3E9C9A" />
      <path d="M2 16.5h96M2 143.5h96" stroke="#CFF2B0" stroke-width={1.2} stroke-linecap="round" />
      {TUFTS.map(([x, y]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x - 2} ${y}l1 -3.6l1 3m0 0l1 -4.4l1 4.4m0 0l1 -3.2l1 3.2`}
          stroke="#4E9A47"
          stroke-width={0.8}
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
        />
      ))}
      <rect
        x={0}
        y={0}
        width={MEADOW_W}
        height={MEADOW_H}
        rx={3}
        fill="none"
        stroke="#1d4d38"
        stroke-width={2.4}
      />
    </g>
  );
}

export interface FrogProps {
  seat: "p1" | "p2";
  x: number;
  y: number;
  /** True for the frog at the top edge: drawn turned half a turn so it looks down the meadow. */
  rival: boolean;
  stunned: boolean;
  /** Tongue extension; 0 hides the tongue. */
  len: number;
  tip: { x: number; y: number };
  testId: string;
}

/** A round tree frog in its seat colour on a lily pad, with a pink tongue ending in a sticky bead. */
export function Frog({ seat, x, y, rival, stunned, len, tip, testId }: FrogProps) {
  const colour = SEAT_COLOUR[seat];
  const dark = SEAT_DARK[seat];
  const belly = SEAT_BELLY[seat];
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-stunned={stunned ? "true" : "false"}
      data-len={len.toFixed(1)}
    >
      {len > 0 ? (
        <g data-testid={`${testId}-tongue`} data-tip-y={tip.y.toFixed(1)}>
          <line
            x1={x}
            y1={y}
            x2={tip.x}
            y2={tip.y}
            stroke="#E85D85"
            stroke-width={2.6}
            stroke-linecap="round"
          />
          <line
            x1={x}
            y1={y}
            x2={tip.x}
            y2={tip.y}
            stroke="#FF9DB8"
            stroke-width={1.1}
            stroke-linecap="round"
          />
          <circle
            cx={tip.x}
            cy={tip.y}
            r={3.2}
            fill="#FF7FA3"
            stroke="#B83A64"
            stroke-width={0.7}
          />
          <circle cx={tip.x - 1} cy={tip.y - 1} r={0.9} fill="#FFE4EC" />
        </g>
      ) : null}
      <g transform={`translate(${x} ${y}) rotate(${rival ? 180 : 0})`}>
        <ellipse
          cx={0}
          cy={1.4}
          rx={FROG_R + 3}
          ry={FROG_R + 1.4}
          fill="#2F7F5E"
          stroke="#1d4d38"
          stroke-width={0.6}
        />
        <path d="M0 1.4L-6 -4" stroke="#1d4d38" stroke-width={0.5} fill="none" opacity={0.6} />
        <ellipse
          cx={-8.2}
          cy={4.2}
          rx={3.4}
          ry={4.6}
          fill={colour}
          stroke={dark}
          stroke-width={0.7}
        />
        <ellipse
          cx={8.2}
          cy={4.2}
          rx={3.4}
          ry={4.6}
          fill={colour}
          stroke={dark}
          stroke-width={0.7}
        />
        <ellipse cx={0} cy={1} rx={8.2} ry={7.6} fill={colour} stroke={dark} stroke-width={0.8} />
        <ellipse cx={0} cy={3} rx={5.2} ry={4.2} fill={belly} />
        <path
          d={stunned ? "M-3 5.6q3 -1.6 6 0" : "M-3.4 5.2q3.4 2.4 6.8 0"}
          stroke={dark}
          stroke-width={0.7}
          stroke-linecap="round"
          fill="none"
        />
        <circle cx={-5} cy={-5.6} r={3.5} fill="#F4F1FA" stroke={dark} stroke-width={0.7} />
        <circle cx={5} cy={-5.6} r={3.5} fill="#F4F1FA" stroke={dark} stroke-width={0.7} />
        {stunned ? (
          <path
            d="M-6.4 -7l2.8 2.8m0 -2.8l-2.8 2.8M3.6 -7l2.8 2.8m0 -2.8l-2.8 2.8"
            stroke="#14162B"
            stroke-width={0.8}
            stroke-linecap="round"
          />
        ) : (
          <>
            <circle cx={-5} cy={-6.3} r={1.6} fill="#14162B" />
            <circle cx={5} cy={-6.3} r={1.6} fill="#14162B" />
            <circle cx={-4.5} cy={-6.9} r={0.5} fill="#FFFFFF" />
            <circle cx={5.5} cy={-6.9} r={0.5} fill="#FFFFFF" />
          </>
        )}
        <circle cx={-3.8} cy={-0.2} r={1} fill={dark} opacity={0.35} />
        <circle cx={4.2} cy={0.8} r={0.8} fill={dark} opacity={0.35} />
      </g>
      {stunned ? (
        <g data-testid={`${testId}-stars`} class="ff__stars" transform={`translate(${x} ${y})`}>
          {[0, 1, 2].map((n) => (
            <path
              key={n}
              d="M0 -1.6l0.5 1l1.1 0.1l-0.8 0.8l0.2 1.1l-1 -0.5l-1 0.5l0.2 -1.1l-0.8 -0.8l1.1 -0.1z"
              fill="#FFD166"
              stroke="#B8860B"
              stroke-width={0.25}
              transform={`rotate(${n * 120}) translate(0 ${rival ? 12 : -12})`}
            />
          ))}
        </g>
      ) : null}
    </g>
  );
}

export interface FlyArtProps {
  x: number;
  y: number;
  vx: number;
  vy: number;
  flap: boolean;
  testId: string;
}

/** A small glossy fly with blurred wings and a faint trail behind it (velocity is per step). */
export function FlyArt({ x, y, vx, vy, flap, testId }: FlyArtProps) {
  const speed = Math.hypot(vx, vy);
  const dx = speed > 0 ? vx / speed : 0;
  const dy = speed > 0 ? vy / speed : 1;
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return (
    <g data-testid={testId} data-x={x.toFixed(1)} data-y={y.toFixed(1)}>
      {[1, 2, 3].map((n) => (
        <circle
          key={n}
          cx={x - dx * n * 3.4}
          cy={y - dy * n * 3.4}
          r={2.2 - n * 0.5}
          fill="#14162B"
          opacity={0.22 - n * 0.05}
        />
      ))}
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <g class={flap ? "ff__wings" : undefined}>
          <ellipse
            cx={-3.1}
            cy={0.4}
            rx={3.1}
            ry={1.5}
            fill="#E8F6FF"
            opacity={0.7}
            transform="rotate(-24 -3.1 0.4)"
          />
          <ellipse
            cx={3.1}
            cy={0.4}
            rx={3.1}
            ry={1.5}
            fill="#E8F6FF"
            opacity={0.7}
            transform="rotate(24 3.1 0.4)"
          />
        </g>
        <ellipse
          cx={0}
          cy={0.8}
          rx={1.7}
          ry={2.6}
          fill="#2B2D4F"
          stroke="#14162B"
          stroke-width={0.35}
        />
        <circle cx={0} cy={-2} r={1.4} fill="#3B3E6B" />
        <circle cx={-0.6} cy={-2.4} r={0.45} fill="#FF8A7A" />
        <circle cx={0.6} cy={-2.4} r={0.45} fill="#FF8A7A" />
        <ellipse cx={-0.5} cy={0} rx={0.45} ry={1} fill="#FFFFFF" opacity={0.55} />
      </g>
    </g>
  );
}

/** A dashed ring on the line where the rival's tongue will land; no dot in the middle. */
export function LandingRing({ x, y, testId }: { x: number; y: number; testId: string }) {
  return (
    <circle
      data-testid={testId}
      data-x={x.toFixed(1)}
      cx={x}
      cy={y}
      r={FROG_R + 1}
      fill="rgba(255,255,255,0.12)"
      stroke="#F4F1FA"
      stroke-width={0.9}
      stroke-dasharray="2 1.8"
    />
  );
}

/** A ring around the frog that fills as the next shot becomes ready. */
export function ReadyRing({
  share,
  x,
  y,
  testId,
}: {
  share: number;
  x: number;
  y: number;
  testId: string;
}) {
  const r = FROG_R + 4.4;
  const circumference = 2 * Math.PI * r;
  return (
    <circle
      data-testid={testId}
      data-share={share.toFixed(2)}
      cx={x}
      cy={y}
      r={r}
      fill="none"
      stroke="#FFD166"
      stroke-width={1.2}
      stroke-linecap="round"
      stroke-dasharray={`${circumference * (1 - share)} ${circumference}`}
      transform={`rotate(-90 ${x} ${y})`}
      opacity={0.9}
    />
  );
}
