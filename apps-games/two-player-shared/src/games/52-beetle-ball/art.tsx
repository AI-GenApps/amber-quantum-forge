import {
  ARENA_H,
  ARENA_W,
  BALL_R,
  BASE_LEFT,
  BASE_RIGHT,
  BEETLE_R,
  WARN_R,
} from "@web-games/two-player-core/games/52-beetle-ball";
import { type Frame, SEAT_COLOUR, SEAT_DARK } from "./frame";

const PEBBLES: readonly (readonly [number, number, number])[] = [
  [14, 30, 1.1],
  [80, 26, 0.9],
  [30, 56, 0.8],
  [70, 62, 1.2],
  [10, 84, 1],
  [90, 90, 0.9],
  [38, 106, 1.1],
  [62, 120, 0.8],
  [22, 128, 1],
  [50, 40, 0.7],
  [78, 110, 0.9],
  [44, 76, 0.7],
];

const STRIPE_W = (BASE_RIGHT - BASE_LEFT) / 8;

interface StripProps {
  y: number;
  seat: "p1" | "p2";
  testId: string;
}

/** A base strip of cream and seat-colour stripes between the corners. */
function Strip({ y, seat, testId }: StripProps) {
  return (
    <g data-testid={testId}>
      <rect x={BASE_LEFT} y={y} width={BASE_RIGHT - BASE_LEFT} height={12} fill="#F6E9C8" />
      {[0, 1, 2, 3].map((n) => (
        <rect
          key={n}
          x={BASE_LEFT + STRIPE_W * (n * 2 + 1)}
          y={y}
          width={STRIPE_W}
          height={12}
          fill={SEAT_COLOUR[seat]}
        />
      ))}
      <rect
        x={BASE_LEFT}
        y={y}
        width={BASE_RIGHT - BASE_LEFT}
        height={12}
        fill="none"
        stroke={SEAT_DARK[seat]}
        stroke-width={0.8}
      />
    </g>
  );
}

export interface ArenaProps {
  frame: Frame;
  /** The seat looking: its own base is the bottom strip, the rival's the top one. */
  seat: "p1" | "p2";
}

/** The dirt arena, drawn once per seat: pebbles, a pale centre line and the two striped bases. */
export function Arena({ frame, seat }: ArenaProps) {
  const { x0, y0, vw, vh } = frame;
  const rival = seat === "p1" ? "p2" : "p1";
  return (
    <g data-testid="bb-arena">
      <rect x={x0} y={y0} width={vw} height={vh} fill="#4a3220" />
      <rect x={0} y={0} width={ARENA_W} height={ARENA_H} rx={3} fill="#A8744A" />
      <rect x={0} y={16} width={ARENA_W} height={128} fill="#B6825A" />
      <path d="M0 80h100" stroke="#8F5E3A" stroke-width={0.9} stroke-dasharray="3 2.4" />
      <circle cx={50} cy={80} r={11} fill="none" stroke="#8F5E3A" stroke-width={0.9} />
      {PEBBLES.map(([x, y, r]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={r * 1.3} ry={r} fill="#8A5A38" opacity={0.7} />
      ))}
      <Strip y={0} seat={rival} testId="bb-base-rival" />
      <Strip y={148} seat={seat} testId="bb-base-mine" />
      <rect
        x={0}
        y={0}
        width={ARENA_W}
        height={ARENA_H}
        rx={3}
        fill="none"
        stroke="#3d2917"
        stroke-width={2.4}
      />
    </g>
  );
}

export interface MiteProps {
  x: number;
  y: number;
  /** 0 to 1: how close a beetle is; the warning ring brightens with it. */
  alarm: number;
  pulse: boolean;
  testId: string;
}

/** A spiky red mite sitting in a corner, ringed by its warning radius. */
export function Mite({ x, y, alarm, pulse, testId }: MiteProps) {
  const spikes = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-alarm={alarm.toFixed(2)}
    >
      <circle
        class={pulse && alarm > 0 ? "bb__warn bb__warn--pulse" : "bb__warn"}
        cx={x}
        cy={y}
        r={WARN_R}
        fill="rgba(214, 48, 49, 0.1)"
        stroke="#D63031"
        stroke-width={0.8}
        stroke-dasharray="2 2"
        opacity={0.28 + alarm * 0.6}
      />
      <g transform={`translate(${x} ${y})`}>
        {spikes.map((a) => (
          <path key={a} d="M-1.3 -3.8L0 -7.6L1.3 -3.8z" fill="#7A1F1F" transform={`rotate(${a})`} />
        ))}
        <circle r={4.6} fill="#E04545" stroke="#7A1F1F" stroke-width={0.7} />
        <circle cx={-1.4} cy={-1.2} r={1.1} fill="#FFF3B0" />
        <circle cx={1.4} cy={-1.2} r={1.1} fill="#FFF3B0" />
        <circle cx={-1.3} cy={-1} r={0.5} fill="#14162B" />
        <circle cx={1.5} cy={-1} r={0.5} fill="#14162B" />
        <path
          d="M-1.8 1.6q1.8 1.4 3.6 0"
          stroke="#7A1F1F"
          stroke-width={0.6}
          fill="none"
          stroke-linecap="round"
        />
      </g>
    </g>
  );
}

export interface BallProps {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dust: boolean;
  testId: string;
}

/** The ball of mud with a glossy highlight and, when it flies, puffs of dust behind it. */
export function MudBall({ x, y, vx, vy, dust, testId }: BallProps) {
  const speed = Math.hypot(vx, vy);
  const dx = speed > 0 ? vx / speed : 0;
  const dy = speed > 0 ? vy / speed : 0;
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-speed={speed.toFixed(1)}
    >
      {dust
        ? [1, 2, 3].map((n) => (
            <circle
              key={n}
              cx={x - dx * n * 4.6}
              cy={y - dy * n * 4.6}
              r={BALL_R * (0.8 - n * 0.14)}
              fill="#E3C9A1"
              opacity={0.5 - n * 0.12}
            />
          ))
        : null}
      <ellipse
        cx={x + 0.9}
        cy={y + 1.6}
        rx={BALL_R}
        ry={BALL_R * 0.86}
        fill="#3d2917"
        opacity={0.4}
      />
      <circle cx={x} cy={y} r={BALL_R} fill="#6B4528" stroke="#3d2917" stroke-width={0.8} />
      <path
        d={`M${x - 3.6} ${y + 1.2}q2 -3 4.6 -1.4M${x - 1} ${y + 3.6}q3 0.4 4.2 -2`}
        stroke="#4F3019"
        stroke-width={0.7}
        fill="none"
        stroke-linecap="round"
      />
      <ellipse
        cx={x - 2.1}
        cy={y - 2.3}
        rx={1.9}
        ry={1.2}
        fill="#FFFFFF"
        opacity={0.45}
        transform={`rotate(-30 ${x - 2.1} ${y - 2.3})`}
      />
    </g>
  );
}

export interface BeetleProps {
  seat: "p1" | "p2";
  x: number;
  y: number;
  /** Degrees to turn the beetle so its head leads. */
  heading: number;
  stunned: boolean;
  /** Length 0 to 1 of the steering arrow; 0 hides it. */
  arrow: number;
  testId: string;
}

/** A chunky beetle seen from above: a round shell with a centre line, short legs and small mandibles. */
export function Beetle({ seat, x, y, heading, stunned, arrow, testId }: BeetleProps) {
  const colour = SEAT_COLOUR[seat];
  const dark = SEAT_DARK[seat];
  const legs = [-2.6, 0.2, 3];
  return (
    <g
      data-testid={testId}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
      data-stunned={stunned ? "true" : "false"}
      transform={`translate(${x} ${y})`}
    >
      <ellipse cx={0.8} cy={1.4} rx={BEETLE_R} ry={BEETLE_R * 0.9} fill="#3d2917" opacity={0.4} />
      <g transform={`rotate(${heading})`}>
        {arrow > 0 ? (
          <path
            d={`M0 -7.4v${-6 * arrow}m-1.7 ${2 * arrow}l1.7 ${-2 * arrow}l1.7 ${2 * arrow}`}
            stroke="#F4F1FA"
            stroke-width={0.8}
            stroke-linecap="round"
            stroke-linejoin="round"
            fill="none"
            opacity={0.85}
          />
        ) : null}
        {legs.map((ly) => (
          <path
            key={ly}
            d={`M-3.8 ${ly}l-2.4 ${ly < 0 ? -1 : 1}M3.8 ${ly}l2.4 ${ly < 0 ? -1 : 1}`}
            stroke={dark}
            stroke-width={1}
            stroke-linecap="round"
          />
        ))}
        <path
          d="M-1.8 -4.6l-1 -2.2M1.8 -4.6l1 -2.2"
          stroke={dark}
          stroke-width={0.9}
          stroke-linecap="round"
        />
        <circle cy={-4.2} r={2.3} fill={dark} />
        <circle cx={-1} cy={-4.6} r={0.45} fill="#F4F1FA" />
        <circle cx={1} cy={-4.6} r={0.45} fill="#F4F1FA" />
        <ellipse cy={0.8} rx={4.4} ry={5} fill={colour} stroke={dark} stroke-width={0.8} />
        <path d="M0 -3.8V5.8" stroke={dark} stroke-width={0.6} />
        <ellipse cx={-1.9} cy={-0.6} rx={0.9} ry={1.5} fill="#FFFFFF" opacity={0.4} />
      </g>
      {stunned ? (
        <g data-testid={`${testId}-dizzy`}>
          <circle
            r={BEETLE_R + 2.4}
            fill="none"
            stroke="#FFD166"
            stroke-width={0.9}
            stroke-dasharray="1.8 1.8"
          />
          <path
            d="M-2.4 -9.2l1 -1.8l1 1.8m2 0l1 -1.8l1 1.8"
            stroke="#FFD166"
            stroke-width={0.7}
            fill="none"
            stroke-linecap="round"
          />
        </g>
      ) : null}
    </g>
  );
}
