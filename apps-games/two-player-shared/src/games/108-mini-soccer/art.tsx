import {
  BALL_RADIUS,
  CENTER_X,
  GOAL_LEFT,
  GOAL_RIGHT,
  KEEPER_RADIUS,
  type Mover,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  PLAYER_RADIUS,
  POCKET_DEPTH,
} from "@web-games/two-player-core/games/108-mini-soccer";
import { CHALK, degrees, netLines, type PitchFrame, STRIPES } from "./frame";

const pocketNet = (top: number) =>
  netLines(GOAL_LEFT, top, GOAL_RIGHT, top + POCKET_DEPTH, 2.5).map((line, i) => (
    <line key={i} class="sc-net" x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
  ));

/**
 * The pitch: a bright striped lawn with white chalk (touchline, halfway line, centre circle, a box
 * and a round spot in front of each goal) and a small goal frame with a pale net at each end. The
 * pitch turns into itself under a half turn, so both seats draw it the same.
 */
export function Pitch({ frame }: { frame: PitchFrame }) {
  return (
    <g class="sc-pitch">
      <rect class="sc-lawn" x={frame.left} y={frame.top} width={frame.wide} height={frame.high} />
      {STRIPES.map((stripe, i) => (
        <rect
          key={i}
          class={stripe.light ? "sc-stripe sc-stripe--light" : "sc-stripe"}
          x="0"
          y={stripe.y}
          width={PITCH_WIDTH}
          height={stripe.height}
        />
      ))}
      <rect class="sc-chalk" x="0" y="0" width={PITCH_WIDTH} height={PITCH_HEIGHT} />
      <line class="sc-chalk" x1="0" y1={PITCH_HEIGHT / 2} x2={PITCH_WIDTH} y2={PITCH_HEIGHT / 2} />
      <circle class="sc-chalk" cx={CHALK.spotX} cy={CHALK.spotY} r={CHALK.circle} />
      <circle class="sc-spot" cx={CHALK.spotX} cy={CHALK.spotY} r="1.1" />
      <rect
        class="sc-chalk"
        x={CENTER_X - CHALK.boxWidth / 2}
        y="0"
        width={CHALK.boxWidth}
        height={CHALK.boxDepth}
      />
      <rect
        class="sc-chalk"
        x={CENTER_X - CHALK.boxWidth / 2}
        y={PITCH_HEIGHT - CHALK.boxDepth}
        width={CHALK.boxWidth}
        height={CHALK.boxDepth}
      />
      {[0, PITCH_HEIGHT].map((y) => (
        <g key={y} class="sc-goal">
          <rect
            class="sc-net-back"
            x={GOAL_LEFT}
            y={y === 0 ? -POCKET_DEPTH : y}
            width={GOAL_RIGHT - GOAL_LEFT}
            height={POCKET_DEPTH}
          />
          {pocketNet(y === 0 ? -POCKET_DEPTH : y)}
          <path
            class="sc-frame"
            d={
              y === 0
                ? `M${GOAL_LEFT} 0V${-POCKET_DEPTH}H${GOAL_RIGHT}V0`
                : `M${GOAL_LEFT} ${y}V${y + POCKET_DEPTH}H${GOAL_RIGHT}V${y}`
            }
          />
          <circle class="sc-post" cx={GOAL_LEFT} cy={y} r="1.4" />
          <circle class="sc-post" cx={GOAL_RIGHT} cy={y} r="1.4" />
        </g>
      ))}
    </g>
  );
}

/**
 * A player seen from above: a round head with a cap band, two shoulder bumps either side, and a
 * short shadow. A keeper is a darker tone with wider glove bumps. It faces along `heading`.
 */
export function Player({
  at,
  colour,
  heading,
  keeper,
  testId,
}: {
  at: Mover;
  colour: string;
  heading: number;
  keeper: boolean;
  testId: string;
}) {
  const r = keeper ? KEEPER_RADIUS : PLAYER_RADIUS;
  const shoulder = r * 0.82;
  const glove = keeper ? r * 0.36 : r * 0.28;
  return (
    <g
      class={keeper ? "sc-player sc-player--keeper" : "sc-player"}
      data-testid={testId}
      data-x={at.x.toFixed(2)}
      data-y={at.y.toFixed(2)}
    >
      <ellipse class="sc-player__shadow" cx={at.x + 1} cy={at.y + r * 0.35} rx={r} ry={r * 0.78} />
      <g
        transform={`translate(${at.x.toFixed(2)} ${at.y.toFixed(2)}) rotate(${degrees(heading).toFixed(1)})`}
      >
        <circle
          class="sc-shoulder"
          cx="-0.5"
          cy={-shoulder}
          r={r * 0.46}
          style={{ fill: colour }}
        />
        <circle class="sc-shoulder" cx="-0.5" cy={shoulder} r={r * 0.46} style={{ fill: colour }} />
        <circle class="sc-glove" cx={r * 0.45} cy={-r * 1.02} r={glove} />
        <circle class="sc-glove" cx={r * 0.45} cy={r * 1.02} r={glove} />
        <circle class="sc-head" r={r * 0.68} style={{ fill: colour }} />
        <path
          class="sc-cap"
          d={`M${-r * 0.1} ${-r * 0.66}A${r * 0.68} ${r * 0.68} 0 0 1 ${-r * 0.1} ${r * 0.66}Z`}
        />
        <circle class="sc-head__shine" cx={r * 0.18} cy={-r * 0.26} r={r * 0.12} />
      </g>
    </g>
  );
}

/** The ball: white with a dark centre patch and three small spots, rolling with its travel. */
export function Ball({
  x,
  y,
  turn,
  testId,
}: {
  x: number;
  y: number;
  turn: number;
  testId: string;
}) {
  const r = BALL_RADIUS;
  return (
    <g class="sc-ball" data-testid={testId} data-x={x.toFixed(2)} data-y={y.toFixed(2)}>
      <ellipse class="sc-ball__shadow" cx={x + 1} cy={y + r * 0.7} rx={r * 0.95} ry={r * 0.6} />
      <circle class="sc-ball__body" cx={x} cy={y} r={r} />
      <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn.toFixed(1)})`}>
        <polygon
          class="sc-ball__patch"
          points={[0, 1, 2, 3, 4, 5]
            .map((n) => {
              const a = (n * Math.PI) / 3;
              return `${(Math.cos(a) * r * 0.42).toFixed(2)},${(Math.sin(a) * r * 0.42).toFixed(2)}`;
            })
            .join(" ")}
        />
        {[0, 2, 4].map((n) => (
          <circle
            key={n}
            class="sc-ball__spot"
            cx={Math.cos((n * Math.PI) / 3 + Math.PI / 6) * r * 0.78}
            cy={Math.sin((n * Math.PI) / 3 + Math.PI / 6) * r * 0.78}
            r={r * 0.17}
          />
        ))}
      </g>
      <ellipse class="sc-ball__shine" cx={x - r * 0.3} cy={y - r * 0.38} rx="1" ry="0.6" />
    </g>
  );
}
