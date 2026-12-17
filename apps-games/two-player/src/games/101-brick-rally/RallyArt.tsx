import {
  BALL_RADIUS,
  type BallView,
  BRICK_HH,
  BRICK_HW,
  type Brick,
  HEIGHT,
  PADDLE_HH,
  PADDLE_HW,
  WIDTH,
} from "@web-games/two-player-core/games/101-brick-rally";
import { isGlass, trailOf } from "./field";

/** The night-slate court: a faint grid, a dotted middle line and a glowing line at each end. */
export function Court({ own, rival }: { own: string; rival: string }) {
  return (
    <g data-testid="rally-court">
      <rect class="rally-floor" x="0" y="0" width={WIDTH} height={HEIGHT} rx="3" />
      {Array.from({ length: 9 }, (_, i) => (
        <line
          key={`h${i}`}
          class="rally-grid"
          x1="0"
          y1={(i + 1) * 16}
          x2={WIDTH}
          y2={(i + 1) * 16}
        />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <line
          key={`v${i}`}
          class="rally-grid"
          x1={(i + 1) * 20}
          y1="0"
          x2={(i + 1) * 20}
          y2={HEIGHT}
        />
      ))}
      <line class="rally-middle" x1="4" y1={HEIGHT / 2} x2="96" y2={HEIGHT / 2} />
      <rect class="rally-wall" x="0" y="0" width={WIDTH} height={HEIGHT} rx="3" />
      <line class="rally-end" x1="2" y1={HEIGHT - 1} x2={WIDTH - 2} y2={HEIGHT - 1} stroke={own} />
      <line class="rally-end" x1="2" y1="1" x2={WIDTH - 2} y2="1" stroke={rival} />
    </g>
  );
}

/** A capsule paddle with a lighter strip down its middle. */
export function Paddle({
  x,
  y,
  colour,
  held,
  testId,
}: {
  x: number;
  y: number;
  colour: string;
  held: boolean;
  testId: string;
}) {
  return (
    <g
      class={held ? "rally-paddle rally-paddle--held" : "rally-paddle"}
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-held={held ? "true" : "false"}
      transform={`translate(${x.toFixed(2)} ${y})`}
    >
      <rect
        class="rally-paddle__body"
        x={-PADDLE_HW}
        y={-PADDLE_HH}
        width={PADDLE_HW * 2}
        height={PADDLE_HH * 2}
        rx={PADDLE_HH}
        fill={colour}
      />
      <rect
        class="rally-paddle__strip"
        x={-PADDLE_HW * 0.45}
        y="-0.55"
        width={PADDLE_HW * 0.9}
        height="1.1"
        rx="0.55"
      />
    </g>
  );
}

/** A small bright ball with a short fading trail; a ball waiting for its serve is a dim ring. */
export function Ball({ ball, trail, testId }: { ball: BallView; trail: boolean; testId: string }) {
  if (!ball.live) {
    return (
      <circle
        class="rally-ball rally-ball--out"
        data-testid={testId}
        data-live="false"
        data-x={ball.x.toFixed(2)}
        data-y={ball.y.toFixed(2)}
        cx={ball.x}
        cy={ball.y}
        r={BALL_RADIUS}
      />
    );
  }
  return (
    <g data-testid={testId} data-live="true" data-x={ball.x.toFixed(2)} data-y={ball.y.toFixed(2)}>
      {trail
        ? trailOf(ball).map((at, i) => (
            <circle
              key={i}
              class="rally-ball__trail"
              cx={at.x}
              cy={at.y}
              r={BALL_RADIUS * (0.85 - i * 0.2)}
              opacity={0.45 - i * 0.13}
            />
          ))
        : null}
      <circle class="rally-ball" cx={ball.x} cy={ball.y} r={BALL_RADIUS} />
      <circle class="rally-ball__shine" cx={ball.x - 0.8} cy={ball.y - 0.8} r="0.8" />
    </g>
  );
}

/** A rounded brick: lilac or mauve with a bevel; the glass-blue ones show a crack after one hit. */
export function BrickShape({
  brick,
  index,
  testId,
}: {
  brick: Brick;
  index: number;
  testId: string;
}) {
  const glass = isGlass(brick);
  const cracked = glass && brick.hits === 1;
  const tone = glass ? "glass" : (index + Math.round(brick.y / 10)) % 2 === 0 ? "lilac" : "mauve";
  return (
    <g
      class={`rally-brick rally-brick--${tone}`}
      data-testid={testId}
      data-hits={brick.hits}
      data-x={brick.x}
      data-y={brick.y}
      transform={`translate(${brick.x} ${brick.y})`}
    >
      <rect
        class="rally-brick__body"
        x={-BRICK_HW}
        y={-BRICK_HH}
        width={BRICK_HW * 2}
        height={BRICK_HH * 2}
        rx="1.6"
      />
      <rect
        class="rally-brick__bevel"
        x={-BRICK_HW + 1}
        y={-BRICK_HH + 0.8}
        width={BRICK_HW * 2 - 2}
        height="1.2"
        rx="0.6"
      />
      {glass ? (
        <rect
          class="rally-brick__frame"
          x={-BRICK_HW + 1.2}
          y={-BRICK_HH + 1.2}
          width={BRICK_HW * 2 - 2.4}
          height={BRICK_HH * 2 - 2.4}
          rx="0.9"
        />
      ) : null}
      {cracked ? <path class="rally-brick__crack" d="M-2 -3L0 -0.5L-1.2 0.8L1.6 3" /> : null}
    </g>
  );
}
