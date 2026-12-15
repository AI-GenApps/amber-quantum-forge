import type { Point, Seat } from "@web-games/two-player-core";
import {
  BALL_R,
  DISC_R,
  GOAL_DEPTH,
  GOAL_X0,
  GOAL_X1,
  MAX_PULL,
  MIN_PULL,
  PITCH_H,
  PITCH_W,
  type PieceView,
  type Pull,
} from "@web-games/two-player-core/games/27-flick-soccer";
import { aimLine, powerStep } from "./geometry";

const STRIPES = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const STRIPE_H = PITCH_H / STRIPES.length;
const BOX_W = 52;
const BOX_D = 24;

/** Paint defs, drawn once per svg: the pale coral net mesh. */
export function PitchDefs() {
  return (
    <defs>
      <pattern id="fs-mesh" width="4" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 2 L2 0 L4 2 L2 4 Z" class="fs-mesh__cell" />
      </pattern>
    </defs>
  );
}

/** A net pocket behind a goal line: a diamond mesh, two posts. `top` puts it above the pitch. */
function Goal({ top }: { top: boolean }) {
  const y = top ? -GOAL_DEPTH : PITCH_H;
  return (
    <g class="fs-goal" data-testid={top ? "goal-top" : "goal-bottom"}>
      <rect
        x={GOAL_X0}
        y={y}
        width={GOAL_X1 - GOAL_X0}
        height={GOAL_DEPTH}
        rx="1.5"
        class="fs-net"
      />
      <rect
        x={GOAL_X0}
        y={y}
        width={GOAL_X1 - GOAL_X0}
        height={GOAL_DEPTH}
        rx="1.5"
        fill="url(#fs-mesh)"
      />
      <circle cx={GOAL_X0} cy={top ? 0 : PITCH_H} r="1.8" class="fs-post" />
      <circle cx={GOAL_X1} cy={top ? 0 : PITCH_H} r="1.8" class="fs-post" />
    </g>
  );
}

/** The side boards, with a gap at each goal mouth. */
const BOARD = `M${GOAL_X0} 0 L2 0 Q0 0 0 2 L0 ${PITCH_H - 2} Q0 ${PITCH_H} 2 ${PITCH_H} L${GOAL_X0} ${PITCH_H} M${GOAL_X1} 0 L${PITCH_W - 2} 0 Q${PITCH_W} 0 ${PITCH_W} 2 L${PITCH_W} ${PITCH_H - 2} Q${PITCH_W} ${PITCH_H} ${PITCH_W - 2} ${PITCH_H} L${GOAL_X1} ${PITCH_H}`;

/**
 * A soft grass pitch with wide mown stripes, chalk lines, a small centre ring, a box in front of
 * each goal and a net pocket behind it. The picture is half-turn symmetric, so every seat draws
 * the same thing; only the corner marks carry the seat colours (own at the bottom).
 */
export function Pitch({ seat }: { seat: Seat }) {
  const rival = seat === "p1" ? "p2" : "p1";
  return (
    <g data-testid="pitch">
      <rect x="-300" y="-300" width="700" height="800" class="fs-surround" />
      <rect x="-3" y="-3" width={PITCH_W + 6} height={PITCH_H + 6} rx="7" class="fs-frame" />
      <clipPath id="fs-clip">
        <rect x="0" y="0" width={PITCH_W} height={PITCH_H} rx="3" />
      </clipPath>
      <g clip-path="url(#fs-clip)">
        {STRIPES.map((i) => (
          <rect
            key={i}
            x="0"
            y={i * STRIPE_H}
            width={PITCH_W}
            height={STRIPE_H + 0.2}
            class={i % 2 === 0 ? "fs-grass fs-grass--a" : "fs-grass fs-grass--b"}
          />
        ))}
      </g>
      <Goal top />
      <Goal top={false} />
      <g class="fs-chalk">
        <rect x="1.2" y="1.2" width={PITCH_W - 2.4} height={PITCH_H - 2.4} rx="2" />
        <line x1="1.2" y1={PITCH_H / 2} x2={PITCH_W - 1.2} y2={PITCH_H / 2} />
        <circle cx={PITCH_W / 2} cy={PITCH_H / 2} r="11" />
        <rect x={(PITCH_W - BOX_W) / 2} y="1.2" width={BOX_W} height={BOX_D} />
        <rect x={(PITCH_W - BOX_W) / 2} y={PITCH_H - 1.2 - BOX_D} width={BOX_W} height={BOX_D} />
      </g>
      <circle cx={PITCH_W / 2} cy={PITCH_H / 2} r="1.2" class="fs-spot" />
      <path d={BOARD} class="fs-board" />
      <g class={`fs-corner fs-corner--${rival}`}>
        <path d="M6 9 L6 4 L12 4 M94 9 L94 4 L88 4" />
      </g>
      <g class={`fs-corner fs-corner--${seat}`}>
        <path
          d={`M6 ${PITCH_H - 9} L6 ${PITCH_H - 4} L12 ${PITCH_H - 4} M94 ${PITCH_H - 9} L94 ${PITCH_H - 4} L88 ${PITCH_H - 4}`}
        />
      </g>
    </g>
  );
}

/** A round token in the seat colour: a lighter inner ring and a small four-point spark. */
export function Disc({
  piece,
  tone,
  index,
  side,
  lit,
  dim,
  held,
  spin,
}: {
  piece: PieceView;
  tone: Seat;
  index: number;
  side: "own" | "rival";
  lit: boolean;
  dim: boolean;
  held: boolean;
  spin: boolean;
}) {
  return (
    <g
      transform={`translate(${piece.x.toFixed(2)} ${piece.y.toFixed(2)})`}
      class={`fs-disc fs-disc--${tone}${dim ? " fs-disc--dim" : ""}${held ? " fs-disc--held" : ""}`}
      data-testid={`disc-${side}-${index}`}
      data-x={piece.x.toFixed(2)}
      data-y={piece.y.toFixed(2)}
    >
      <circle cx="0.7" cy="1.1" r={DISC_R} class="fs-disc__shadow" />
      {lit ? <circle r={DISC_R + 2.4} class={spin ? "fs-halo fs-halo--spin" : "fs-halo"} /> : null}
      <circle r={DISC_R} class="fs-disc__body" />
      <circle r={DISC_R * 0.68} class="fs-disc__ring" />
      <path
        d="M0 -2.6 L0.8 -0.8 L2.6 0 L0.8 0.8 L0 2.6 L-0.8 0.8 L-2.6 0 L-0.8 -0.8 Z"
        class="fs-disc__spark"
      />
    </g>
  );
}

const SPOTS = [0, 1, 2, 3, 4, 5].map((i) => {
  const a = (i * Math.PI) / 3 + Math.PI / 6;
  return { x: Math.cos(a) * BALL_R * 0.6, y: Math.sin(a) * BALL_R * 0.6 };
});

/** The ball: white with a six-spot ring. It turns with its speed unless motion is reduced. */
export function Ball({ piece, spin }: { piece: PieceView; spin: boolean }) {
  const angle = spin ? ((piece.x + piece.y) * 9) % 360 : 0;
  return (
    <g
      transform={`translate(${piece.x.toFixed(2)} ${piece.y.toFixed(2)})`}
      data-testid="ball"
      data-x={piece.x.toFixed(2)}
      data-y={piece.y.toFixed(2)}
    >
      <circle cx="0.6" cy="1" r={BALL_R} class="fs-ball__shadow" />
      <circle r={BALL_R} class="fs-ball__body" />
      <g transform={`rotate(${angle.toFixed(1)})`}>
        {SPOTS.map((spot, i) => (
          <circle key={i} cx={spot.x} cy={spot.y} r="0.62" class="fs-ball__spot" />
        ))}
      </g>
    </g>
  );
}

/** The held pull: a band from the disc to the finger, tinted by power, and the aim line beyond. */
export function Band({ disc, pull }: { disc: Point; pull: Pull }) {
  const length = Math.hypot(pull.dx, pull.dy);
  const power = Math.min(1, length / MAX_PULL);
  const armed = length >= MIN_PULL;
  const end = { x: disc.x + pull.dx, y: disc.y + pull.dy };
  const line = armed ? aimLine(disc, pull) : null;
  return (
    <g
      data-testid="band"
      data-armed={armed ? "true" : "false"}
      data-power={power.toFixed(2)}
      data-step={powerStep(power)}
    >
      {line ? (
        <line
          x1={line[0].x}
          y1={line[0].y}
          x2={line[1].x}
          y2={line[1].y}
          class="fs-aim"
          data-testid="aim-line"
        />
      ) : null}
      <line
        x1={disc.x}
        y1={disc.y}
        x2={end.x}
        y2={end.y}
        class={`fs-band fs-band--${armed ? powerStep(power) : "idle"}`}
      />
      <circle cx={end.x} cy={end.y} r="2.4" class="fs-knob" />
    </g>
  );
}
