import type { Seat } from "@web-games/two-player-core";
import { BALL_RADIUS, RACKET_RADIUS } from "@web-games/two-player-core/games/102-table-tennis";
import { PALETTE } from "../../theme";
import { SEAT_COLOUR, SEAT_DEEP } from "./colours";

export interface RacketProps {
  x: number;
  y: number;
  seat: Seat;
  /** True for the racket on the far side: its handle points up, away from the net. */
  far?: boolean;
  held?: boolean;
  /** 0 to 1; below 1 the racket is faded (the far racket near the view's edge). */
  opacity?: number;
  testId: string;
}

/** A round racket: a soft shadow, a disc blade with a rubber ring, and a short wooden handle. */
export function Racket({
  x,
  y,
  seat,
  far = false,
  held = false,
  opacity = 1,
  testId,
}: RacketProps) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      opacity={opacity < 1 ? opacity.toFixed(2) : undefined}
      data-testid={testId}
      data-held={held ? "true" : "false"}
    >
      <circle r={RACKET_RADIUS + 1.8} cy={1.6} fill="#000" opacity={0.22} />
      <g transform={far ? "scale(1 -1)" : undefined}>
        <rect
          x={-1.7}
          y={RACKET_RADIUS - 2}
          width={3.4}
          height={8.5}
          rx={1.7}
          fill="#C99A62"
          stroke="#8B6234"
          stroke-width={0.4}
        />
        <circle r={RACKET_RADIUS} fill={SEAT_DEEP[seat]} />
        <circle r={RACKET_RADIUS - 1.4} fill={SEAT_COLOUR[seat]} />
        <circle
          r={RACKET_RADIUS - 3.6}
          fill="none"
          stroke="#fff"
          stroke-width={0.6}
          opacity={0.7}
        />
        <circle r={1.6} fill="#fff" opacity={0.85} />
      </g>
      {held ? (
        <circle
          r={RACKET_RADIUS + 2.4}
          fill="none"
          stroke={PALETTE.butter}
          stroke-width={0.8}
          stroke-dasharray="2.4 2"
        />
      ) : null}
    </g>
  );
}

export interface BallProps {
  x: number;
  y: number;
  spin: number;
  /** Earlier positions, oldest first. Empty when motion is reduced. */
  trail: readonly { x: number; y: number }[];
}

/** Spin shows as a small arc around the ball, bending the way the ball turns. */
const SPIN_SHOWN = 0.12;

/** The ball: a short fading trail (it curves with the ball), a shadow, the white ball, a spin mark. */
export function Ball({ x, y, spin, trail }: BallProps) {
  const turning = Math.abs(spin) >= SPIN_SHOWN;
  const sign = spin > 0 ? 1 : -1;
  const r = BALL_RADIUS + 2.4;
  return (
    <g data-testid="ball" data-spin={spin.toFixed(2)}>
      {trail.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={BALL_RADIUS * (0.4 + (0.55 * (index + 1)) / trail.length)}
          fill="#fff"
          opacity={(0.35 * (index + 1)) / trail.length}
        />
      ))}
      <circle cx={x} cy={y} r={BALL_RADIUS + 1.8} fill="#fff" opacity={0.2} />
      <ellipse
        cx={x + 0.9}
        cy={y + 1.5}
        rx={BALL_RADIUS}
        ry={BALL_RADIUS * 0.8}
        fill="#000"
        opacity={0.22}
      />
      <circle cx={x} cy={y} r={BALL_RADIUS} fill="#fff" stroke="#C9CCE0" stroke-width={0.4} />
      <circle cx={x - 0.7} cy={y - 0.8} r={0.7} fill="#fff" />
      {turning ? (
        <path
          d={`M${x - r} ${y}A${r} ${r} 0 0 ${sign > 0 ? 1 : 0} ${x + r * 0.7} ${y - r * 0.7}`}
          fill="none"
          stroke={PALETTE.butter}
          stroke-width={0.7}
          stroke-linecap="round"
          opacity={Math.min(1, 0.4 + Math.abs(spin))}
          data-testid="spin-mark"
        />
      ) : null}
    </g>
  );
}
