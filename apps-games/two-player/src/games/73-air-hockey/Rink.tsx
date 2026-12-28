import {
  HEIGHT,
  type HockeyView,
  MOUTH,
  MOUTH_LEFT,
  PADDLE_RADIUS,
  PUCK_RADIUS,
  WIDTH,
} from "@web-games/two-player-core/games/73-air-hockey";
import { PALETTE } from "../../theme";
import { sprite } from "../../themes/sprites";
import { SEAT_COLOUR } from "./colours";

const HALF_LINE = HEIGHT / 2;

/** One goal mouth: a dark notch in the rail with two posts. `flash` lights it for the scorer. */
function Goal({ y, colour, flash }: { y: number; colour: string; flash: boolean }) {
  const edge = y === 0 ? -1 : 1;
  return (
    <g data-testid={y === 0 ? "goal-far" : "goal-own"}>
      <rect
        x={MOUTH_LEFT}
        y={y === 0 ? -6 : HEIGHT - 2}
        width={MOUTH}
        height={8}
        rx={3}
        fill={PALETTE.ink}
        stroke={colour}
        stroke-width={1.2}
        class={flash ? "hockey__goal--flash" : undefined}
      />
      <circle cx={MOUTH_LEFT} cy={y} r={2.4} fill={PALETTE.butter} />
      <circle cx={MOUTH_LEFT + MOUTH} cy={y} r={2.4} fill={PALETTE.butter} />
      <path
        d={`M${MOUTH_LEFT + 6} ${y + edge * -3}h${MOUTH - 12}`}
        stroke={colour}
        stroke-width={0.8}
        stroke-dasharray="2 2"
        opacity={0.7}
      />
    </g>
  );
}

/** The rink floor, rails, centre circle and both goals, drawn in rink units. */
export function RinkFloor({ view }: { view: HockeyView }) {
  const own = SEAT_COLOUR[view.you];
  const rival = SEAT_COLOUR[view.you === "p1" ? "p2" : "p1"];
  return (
    <g data-testid="rink-floor">
      <rect x={0} y={0} width={WIDTH} height={HEIGHT} rx={12} fill="#1E2247" />
      <rect
        x={0}
        y={HALF_LINE}
        width={WIDTH}
        height={HALF_LINE}
        rx={12}
        fill={own}
        opacity={0.12}
      />
      <rect x={0} y={0} width={WIDTH} height={HALF_LINE} rx={12} fill={rival} opacity={0.1} />
      <circle
        cx={WIDTH / 2}
        cy={HALF_LINE}
        r={15}
        fill="none"
        stroke={PALETTE.mist}
        stroke-width={1}
        stroke-dasharray="3 3"
        opacity={0.6}
      />
      {[28, 72].map((x) => (
        <g key={x} opacity={0.35}>
          <circle cx={x} cy={HEIGHT - 40} r={1.6} fill={own} />
          <circle cx={x} cy={40} r={1.6} fill={rival} />
        </g>
      ))}
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        rx={12}
        fill="none"
        stroke={PALETTE.mist}
        stroke-width={3}
      />
      <Goal y={HEIGHT} colour={own} flash={view.scorer !== null && view.scorer !== view.you} />
      <Goal y={0} colour={rival} flash={view.scorer === view.you} />
    </g>
  );
}

export interface PaddleProps {
  x: number;
  y: number;
  colour: string;
  held?: boolean;
  testId: string;
}

/** A round paddle: a soft shadow, a body in the seat colour, a ring and a knob. */
export function Paddle({ x, y, colour, held = false, testId }: PaddleProps) {
  const picture = sprite("73-air-hockey", colour === SEAT_COLOUR.p1 ? "p1" : "p2");
  return (
    <g transform={`translate(${x} ${y})`} data-testid={testId} data-held={held ? "true" : "false"}>
      <circle r={PADDLE_RADIUS + 2.2} cy={1.2} fill="#000" opacity={0.28} />
      <circle r={PADDLE_RADIUS} fill={colour} />
      <circle
        r={PADDLE_RADIUS - 2.2}
        fill="none"
        stroke={PALETTE.paper}
        stroke-width={0.9}
        opacity={0.85}
      />
      <circle r={2.6} fill={PALETTE.paper} />
      {picture && (
        <image
          href={picture}
          x={-9.375}
          y={-9.375}
          width={18.75}
          height={18.75}
          pointer-events="none"
        />
      )}
      {held ? (
        <circle
          r={PADDLE_RADIUS + 2.6}
          fill="none"
          stroke={PALETTE.butter}
          stroke-width={1}
          opacity={0.9}
        />
      ) : null}
    </g>
  );
}

export interface PuckProps {
  x: number;
  y: number;
  /** Earlier positions, oldest first. Empty when motion is reduced. */
  trail: readonly { x: number; y: number }[];
}

/** The puck: a glow, a butter disc with a rim, and a short fading trail. */
export function Puck({ x, y, trail }: PuckProps) {
  return (
    <g data-testid="puck">
      {trail.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={PUCK_RADIUS * (0.35 + (0.5 * (index + 1)) / trail.length)}
          fill={PALETTE.butter}
          opacity={(0.22 * (index + 1)) / trail.length}
        />
      ))}
      <circle cx={x} cy={y} r={PUCK_RADIUS + 2.8} fill={PALETTE.butter} opacity={0.22} />
      <circle
        cx={x}
        cy={y}
        r={PUCK_RADIUS}
        fill={PALETTE.butter}
        stroke={PALETTE.ink}
        stroke-width={1}
      />
      <circle
        cx={x}
        cy={y}
        r={PUCK_RADIUS - 1.8}
        fill="none"
        stroke={PALETTE.ink}
        stroke-width={0.6}
        opacity={0.6}
      />
    </g>
  );
}
