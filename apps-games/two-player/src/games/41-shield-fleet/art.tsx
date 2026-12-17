import type { Seat } from "@web-games/two-player-core";
import {
  BALL_R,
  CENTRE_X,
  HULL_W,
  hullY,
  SEA_W,
  SHIELD_THICK,
  SHIELD_W,
} from "@web-games/two-player-core/games/41-shield-fleet";
import { BOAT_DEPTH } from "./layout";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;

/** Deep teal water with soft wave bands across the sea. */
export function Sea({ from, to }: { from: number; to: number }) {
  const bands: number[] = [];
  for (let y = Math.ceil(from / 14) * 14; y < to; y += 14) bands.push(y);
  return (
    <g>
      <rect class="sf-sea" x="-20" y={from} width={SEA_W + 40} height={to - from} />
      {bands.map((y, i) => (
        <path
          key={y}
          class="sf-wave"
          d={`M-6 ${y + (i % 2) * 3} q6.2 -3.4 12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0`}
        />
      ))}
    </g>
  );
}

/** A small wooden boat seen from above: bow toward the rival, striped sail, a cannon that can turn. */
export function Boat({
  seat,
  angle,
  flash,
  hurt,
}: {
  seat: Seat;
  /** Barrel heading in degrees, 0 pointing up. */
  angle: number;
  /** True while the cannon shows its warning flash. */
  flash: boolean;
  /** True just after the boat was hit. */
  hurt: boolean;
}) {
  const front = hullY("p1");
  const half = HULL_W / 2;
  const left = CENTRE_X - half;
  const right = CENTRE_X + half;
  const back = front + BOAT_DEPTH;
  const colour = SEAT_COLOUR[seat];
  return (
    <g class={`sf-boat${hurt ? " sf-boat--hurt" : ""}`} data-testid={`sf-boat-${seat}`}>
      <path
        class="sf-hull"
        d={`M${left} ${back - 4} L${left} ${front + 8} Q${left + 4} ${front + 0.5} ${CENTRE_X} ${front - 0.6} Q${right - 4} ${front + 0.5} ${right} ${front + 8} L${right} ${back - 4} Q${CENTRE_X} ${back + 2.6} ${left} ${back - 4}Z`}
      />
      <path
        class="sf-hull__rim"
        d={`M${left + 2} ${front + 9} Q${left + 5} ${front + 3} ${CENTRE_X} ${front + 2} Q${right - 5} ${front + 3} ${right - 2} ${front + 9}`}
        style={{ stroke: colour }}
      />
      {[0.34, 0.5, 0.66].map((f) => (
        <line
          key={f}
          class="sf-deck"
          x1={left + 4}
          x2={right - 4}
          y1={front + 4 + (back - front) * f}
          y2={front + 4 + (back - front) * f}
        />
      ))}
      <rect class="sf-sail" x={CENTRE_X - 15} y={front + 9} width="30" height="7" rx="1.5" />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={CENTRE_X - 15 + i * 7.5}
          y={front + 9}
          width="3.75"
          height="7"
          fill={colour}
        />
      ))}
      <circle class="sf-mast" cx={CENTRE_X} cy={front + 12.5} r="1.7" />
      <g
        transform={`translate(${CENTRE_X} ${front + 4.4}) rotate(${angle})`}
        data-testid={`sf-cannon-${seat}`}
        data-angle={angle.toFixed(1)}
      >
        <rect class="sf-barrel" x="-1.5" y="-6.4" width="3" height="7.6" rx="1" />
        <circle class="sf-barrel__base" r="2.4" />
        {flash ? (
          <g data-testid={`sf-flash-${seat}`} class="sf-flash">
            <path
              class="sf-flash__star"
              d="M0 -12 L1.4 -8 L5 -9.4 L3 -6.4 L6 -4 L2.4 -4.4 L1.4 -1 L0 -4.2 L-1.4 -1 L-2.4 -4.4 L-6 -4 L-3 -6.4 L-5 -9.4 L-1.4 -8Z"
            />
          </g>
        ) : null}
      </g>
    </g>
  );
}

/** A kite-shaped shield with a bright rim and a stripe down the middle in the seat colour. */
export function Shield({ seat, x, y }: { seat: Seat; x: number; y: number }) {
  const hw = SHIELD_W / 2;
  const hh = SHIELD_THICK / 2 + 1.2;
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-testid={`sf-shield-${seat}`}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
    >
      <path
        class="sf-shield"
        d={`M${-hw} 0 L${-hw * 0.45} ${-hh} L${hw * 0.45} ${-hh} L${hw} 0 L${hw * 0.45} ${hh} L${-hw * 0.45} ${hh}Z`}
      />
      <path
        class="sf-shield__rim"
        d={`M${-hw + 1.6} 0 L${-hw * 0.45} ${-hh + 1} L${hw * 0.45} ${-hh + 1}`}
      />
      <rect
        x={-1.5}
        y={-hh + 0.8}
        width="3"
        height={hh * 2 - 1.6}
        rx="1"
        fill={SEAT_COLOUR[seat]}
      />
    </g>
  );
}

/** An iron ball with a short smoke trail behind it and a ring in the shooter's colour. */
export function Cannonball({
  id,
  shooter,
  x,
  y,
  vx,
  vy,
  trail,
}: {
  id: number;
  shooter: Seat;
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: boolean;
}) {
  const speed = Math.hypot(vx, vy) || 1;
  const bx = -vx / speed;
  const by = -vy / speed;
  return (
    <g
      data-testid={`sf-ball-${id}`}
      data-shooter={shooter}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
    >
      {trail
        ? [1, 2, 3].map((i) => (
            <circle
              key={i}
              class="sf-smoke"
              cx={x + bx * i * 3.2}
              cy={y + by * i * 3.2}
              r={BALL_R * (1 - i * 0.16)}
              style={{ opacity: 0.4 - i * 0.1 }}
            />
          ))
        : null}
      <circle class="sf-ball" cx={x} cy={y} r={BALL_R} style={{ stroke: SEAT_COLOUR[shooter] }} />
      <circle class="sf-ball__shine" cx={x - 0.8} cy={y - 0.8} r="0.7" />
    </g>
  );
}

/** A ring splash where a ball was blocked, or a burst where it hit the hull. */
export function Splash({
  kind,
  x,
  y,
  animate,
}: {
  kind: "block" | "hit";
  x: number;
  y: number;
  animate: boolean;
}) {
  return (
    <g
      data-testid={`sf-splash-${kind}`}
      class={`sf-splash sf-splash--${kind}${animate ? "" : " sf-splash--still"}`}
    >
      <circle class="sf-splash__ring" cx={x} cy={y} r="5" />
      <circle class="sf-splash__ring sf-splash__ring--wide" cx={x} cy={y} r="8" />
      {kind === "hit" ? (
        <path
          class="sf-splash__burst"
          d={`M${x - 7} ${y} L${x - 2} ${y - 1.4} L${x} ${y - 7} L${x + 2} ${y - 1.4} L${x + 7} ${y} L${x + 2} ${y + 1.4} L${x} ${y + 5} L${x - 2} ${y + 1.4}Z`}
        />
      ) : null}
    </g>
  );
}

/** A small marker at the top edge: a ball is coming from the rival's half. */
export function IncomingMarker({ x, y }: { x: number; y: number }) {
  return (
    <path
      data-testid="sf-incoming"
      class="sf-incoming"
      d={`M${x - 3} ${y} L${x + 3} ${y} L${x} ${y + 5}Z`}
    />
  );
}
