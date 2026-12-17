import {
  BALL_R,
  POOL_H,
  POOL_W,
  SWIMMER_R,
  type SwimmerView,
} from "@web-games/two-player-core/games/111-beach-ball";
import { dashLeft, dashReady, type PoolFrame, panelPath, wavePath } from "./frame";

/** Bush centres down both sides of the lawn, a fixed scatter so every seat draws the same rim. */
const BUSHES = [10, 38, 66, 94, 122, 150].flatMap((y, i) => [
  { x: -7 - (i % 2) * 2, y: y + 4, r: 7 + (i % 3) },
  { x: POOL_W + 7 + ((i + 1) % 2) * 2, y: y - 4, r: 7 + ((i + 1) % 3) },
]);

const GLINTS = [
  { x: 14, y: 30 },
  { x: 62, y: 18 },
  { x: 30, y: 74 },
  { x: 78, y: 62 },
  { x: 20, y: 118 },
  { x: 70, y: 104 },
  { x: 48, y: 140 },
];

/**
 * The lagoon: a lawn with round bushes, the water with diagonal glints, and a wavy banded strip at
 * each end. The strip at the bottom is this seat's end, in the seat's colour; the top is the rival's.
 */
export function Lagoon({
  frame,
  own,
  rival,
  tick,
  drift,
}: {
  frame: PoolFrame;
  own: string;
  rival: string;
  tick: number;
  drift: boolean;
}) {
  const shift = drift ? (tick * 0.04) % 16 : 0;
  return (
    <g class="bb-lagoon">
      <rect class="bb-lawn" x={frame.left} y={frame.top} width={frame.wide} height={frame.high} />
      {BUSHES.map((bush, i) => (
        <g key={i}>
          <circle class="bb-bush bb-bush--dark" cx={bush.x + 1} cy={bush.y + 1.4} r={bush.r} />
          <circle class="bb-bush" cx={bush.x} cy={bush.y} r={bush.r} />
          <circle
            class="bb-bush__shine"
            cx={bush.x - bush.r * 0.3}
            cy={bush.y - bush.r * 0.35}
            r={bush.r * 0.28}
          />
        </g>
      ))}
      <rect class="bb-water" x="-1.5" y="-1.5" width={POOL_W + 3} height={POOL_H + 3} rx="4" />
      <g class="bb-glints">
        {GLINTS.map((glint, i) => (
          <path key={i} class="bb-glint" d={`M${glint.x + shift} ${glint.y}l9 -5`} />
        ))}
      </g>
      <g class="bb-strip bb-strip--rival">
        <rect
          class="bb-strip__band"
          x="0"
          y="0"
          width={POOL_W}
          height="9"
          style={{ fill: rival }}
        />
        <path class="bb-strip__wave" d={wavePath(4.5, 2.2, 5)} />
        <line class="bb-strip__line" x1="0" y1="9" x2={POOL_W} y2="9" />
      </g>
      <g class="bb-strip bb-strip--own">
        <rect
          class="bb-strip__band"
          x="0"
          y={POOL_H - 9}
          width={POOL_W}
          height="9"
          style={{ fill: own }}
        />
        <path class="bb-strip__wave" d={wavePath(POOL_H - 4.5, 2.2, 5)} />
        <line class="bb-strip__line" x1="0" y1={POOL_H - 9} x2={POOL_W} y2={POOL_H - 9} />
      </g>
      <line class="bb-mid" x1="0" y1={POOL_H / 2} x2={POOL_W} y2={POOL_H / 2} />
      <rect class="bb-edge" x="-1.5" y="-1.5" width={POOL_W + 3} height={POOL_H + 3} rx="4" />
    </g>
  );
}

const PANELS = ["#ff6b57", "#fff3df", "#4f9dff", "#ff6b57", "#fff3df", "#4f9dff"];

/** The six-panel beach ball in coral, cream and blue with a soft shadow; it turns as it travels. */
export function Ball({
  x,
  y,
  vx,
  vy,
  spin,
  testId,
}: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  testId: string;
}) {
  const turn = spin * 0.02 * (Math.hypot(vx, vy) / 40);
  return (
    <g
      class="bb-ball"
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      data-vx={vx.toFixed(1)}
      data-vy={vy.toFixed(1)}
    >
      <ellipse
        class="bb-ball__shadow"
        cx={x + 1.8}
        cy={y + BALL_R * 0.85}
        rx={BALL_R * 0.95}
        ry={BALL_R * 0.55}
      />
      <g transform={`translate(${x} ${y}) rotate(${turn.toFixed(1)})`}>
        {PANELS.map((fill, i) => (
          <path
            key={i}
            class="bb-ball__panel"
            d={panelPath(BALL_R, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3)}
            style={{ fill }}
          />
        ))}
        <circle class="bb-ball__rim" r={BALL_R} />
        <circle class="bb-ball__cap" r="1.3" />
      </g>
      <ellipse
        class="bb-ball__shine"
        cx={x - BALL_R * 0.35}
        cy={y - BALL_R * 0.4}
        rx="2"
        ry="1.2"
      />
    </g>
  );
}

/**
 * A swimmer: an otter pup on a ring float in the seat's colour. A ripple trails behind while it
 * moves, a splash bursts out while it dashes, and a ring round the float fills as the dash recharges.
 */
export function Swimmer({
  at,
  colour,
  testId,
  motion,
}: {
  at: SwimmerView;
  colour: string;
  testId: string;
  motion: boolean;
}) {
  const speed = Math.hypot(at.vx, at.vy);
  const ux = speed > 2 ? at.vx / speed : 0;
  const uy = speed > 2 ? at.vy / speed : 0;
  const ready = dashReady(at.cooldown);
  const burst = dashLeft(at.dash);
  const ringR = SWIMMER_R + 1.8;
  const circumference = 2 * Math.PI * ringR;
  return (
    <g
      class="bb-swimmer"
      data-testid={testId}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
      data-dash={at.dash}
      data-cooldown={at.cooldown}
    >
      {motion && speed > 2
        ? [1, 2, 3].map((n) => (
            <circle
              key={n}
              class="bb-ripple"
              cx={at.x - ux * n * 5}
              cy={at.y - uy * n * 5}
              r={SWIMMER_R * (1.05 - n * 0.14)}
              style={{ opacity: 0.4 - n * 0.1 }}
            />
          ))
        : null}
      {at.dash > 0 ? (
        <g class="bb-splash" data-testid={`${testId}-splash`}>
          {[0, 1, 2, 3, 4, 5].map((n) => {
            const angle = (n / 6) * Math.PI * 2 + 0.3;
            const out = SWIMMER_R * (1.1 + (motion ? 1 - burst : 0.4) * 0.9);
            return (
              <circle
                key={n}
                class="bb-splash__drop"
                cx={at.x + Math.cos(angle) * out}
                cy={at.y + Math.sin(angle) * out}
                r={1.5 - (motion ? (1 - burst) * 0.7 : 0.3)}
              />
            );
          })}
        </g>
      ) : null}
      <circle
        class="bb-dashring"
        cx={at.x}
        cy={at.y}
        r={ringR}
        style={{
          strokeDasharray: `${(circumference * ready).toFixed(2)} ${circumference.toFixed(2)}`,
          opacity: ready >= 1 ? 0.25 : 0.9,
        }}
        transform={`rotate(-90 ${at.x} ${at.y})`}
      />
      <g transform={`translate(${at.x} ${at.y})`}>
        <circle class="bb-float__shadow" cx="1" cy="1.6" r={SWIMMER_R} />
        <circle class="bb-float" r={SWIMMER_R} style={{ fill: colour }} />
        {[0, 1, 2, 3].map((n) => (
          <path
            key={n}
            class="bb-float__band"
            d={panelPath(SWIMMER_R, (n * Math.PI) / 2 + 0.1, (n * Math.PI) / 2 + 0.7)}
          />
        ))}
        <circle class="bb-float__hole" r={SWIMMER_R * 0.58} />
        <circle class="bb-otter__ear" cx="-2.6" cy="-2.9" r="1.1" />
        <circle class="bb-otter__ear" cx="2.6" cy="-2.9" r="1.1" />
        <circle class="bb-otter" r="3.4" />
        <ellipse class="bb-otter__snout" cx="0" cy="1" rx="1.9" ry="1.4" />
        <circle class="bb-otter__nose" cx="0" cy="0.3" r="0.55" />
        <circle class="bb-otter__eye" cx="-1.3" cy="-0.9" r="0.45" />
        <circle class="bb-otter__eye" cx="1.3" cy="-0.9" r="0.45" />
      </g>
    </g>
  );
}
