import {
  BALL_RADIUS,
  FLIPPER_HALF_BASE,
  FLIPPER_HALF_TIP,
  type FlipperView,
  POST_LIGHT_TICKS,
  POSTS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  WALLS,
} from "@web-games/two-player-core/games/106-pinball-duel";
import { fieldPath, flipperPath, glowOf, type TableFrame } from "./frame";

const LANES = [28, 50, 72];

/**
 * The table: an indigo night backdrop, a chrome rim following the curved walls, a lighter glow in
 * the middle, a dashed centre line, a drain bay at each end (this seat's end in its own colour)
 * and three small arrow lanes. Everything is half-turn symmetric, so both seats draw it the same.
 */
export function Table({ frame, own, rival }: { frame: TableFrame; own: string; rival: string }) {
  return (
    <g class="pd-table">
      <rect
        class="pd-backdrop"
        x={frame.left}
        y={frame.top}
        width={frame.wide}
        height={frame.high}
      />
      <path class="pd-field" d={fieldPath()} />
      <ellipse class="pd-glow" cx={TABLE_WIDTH / 2} cy={TABLE_HEIGHT / 2} rx="34" ry="46" />
      <line
        class="pd-centre"
        x1="6"
        y1={TABLE_HEIGHT / 2}
        x2={TABLE_WIDTH - 6}
        y2={TABLE_HEIGHT / 2}
      />
      <circle class="pd-ring" cx={TABLE_WIDTH / 2} cy={TABLE_HEIGHT / 2} r="14" />
      <rect class="pd-bay" x="22" y="170" width="56" height="20" rx="4" style={{ fill: own }} />
      <rect class="pd-bay" x="22" y="0" width="56" height="20" rx="4" style={{ fill: rival }} />
      {LANES.map((x) => (
        <g key={x}>
          <path class="pd-arrow" d={`M${x - 3} 142l3 -5l3 5`} />
          <path class="pd-arrow" d={`M${x - 3} 48l3 5l3 -5`} />
        </g>
      ))}
      {WALLS.map((wall, i) => (
        <line key={i} class="pd-rail" x1={wall.ax} y1={wall.ay} x2={wall.bx} y2={wall.by} />
      ))}
    </g>
  );
}

/** A round post with a ring light that glows while it is lit after a hit. */
export function Post({
  index,
  age,
  testId,
}: {
  index: number;
  age: number | null;
  testId: string;
}) {
  const post = POSTS[index];
  if (!post) return null;
  const glow = glowOf(age, POST_LIGHT_TICKS);
  return (
    <g
      class="pd-post"
      data-testid={testId}
      data-lit={glow > 0 ? "true" : "false"}
      data-glow={glow.toFixed(2)}
    >
      <circle class="pd-post__shadow" cx={post.x + 0.8} cy={post.y + 1.2} r={post.r} />
      <circle
        class="pd-post__ring"
        cx={post.x}
        cy={post.y}
        r={post.r}
        style={{ opacity: 0.55 + glow * 0.45 }}
      />
      <circle class="pd-post__cap" cx={post.x} cy={post.y} r={post.r * 0.62} />
      <circle
        class="pd-post__light"
        cx={post.x}
        cy={post.y}
        r={post.r + 1.6}
        style={{ opacity: glow }}
      />
      <circle
        class="pd-post__shine"
        cx={post.x - post.r * 0.25}
        cy={post.y - post.r * 0.3}
        r={post.r * 0.18}
      />
    </g>
  );
}

/** A glossy flipper in its seat's colour: tapered body, rounded pivot cap, a pale highlight stripe. */
export function Flipper({
  at,
  colour,
  testId,
}: {
  at: FlipperView;
  colour: string;
  testId: string;
}) {
  return (
    <g
      class="pd-flipper"
      data-testid={testId}
      data-lift={at.lift.toFixed(2)}
      data-down={at.down ? "true" : "false"}
    >
      <path
        class="pd-flipper__body"
        d={flipperPath(at, FLIPPER_HALF_BASE, FLIPPER_HALF_TIP)}
        style={{ fill: colour }}
      />
      <line
        class="pd-flipper__shine"
        x1={at.pivot.x * 0.78 + at.tip.x * 0.22}
        y1={at.pivot.y * 0.78 + at.tip.y * 0.22 - 0.7}
        x2={at.pivot.x * 0.2 + at.tip.x * 0.8}
        y2={at.pivot.y * 0.2 + at.tip.y * 0.8 - 0.7}
      />
      <circle class="pd-flipper__cap" cx={at.pivot.x} cy={at.pivot.y} r={FLIPPER_HALF_BASE + 0.6} />
      <circle class="pd-flipper__pin" cx={at.pivot.x} cy={at.pivot.y} r="0.9" />
    </g>
  );
}

/** The silver ball: a soft shadow, a radial body, a highlight and (with motion) a short streak. */
export function Ball({
  x,
  y,
  vx,
  vy,
  streak,
  testId,
}: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  streak: boolean;
  testId: string;
}) {
  const speed = Math.hypot(vx, vy);
  const length = Math.min(9, speed * 0.05);
  return (
    <g
      class="pd-ball"
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      data-vx={vx.toFixed(1)}
      data-vy={vy.toFixed(1)}
    >
      {streak && speed > 20 ? (
        <line
          class="pd-ball__streak"
          data-testid={`${testId}-streak`}
          x1={x}
          y1={y}
          x2={x - (vx / speed) * length}
          y2={y - (vy / speed) * length}
        />
      ) : null}
      <ellipse
        class="pd-ball__shadow"
        cx={x + 1.2}
        cy={y + BALL_RADIUS * 0.8}
        rx={BALL_RADIUS * 0.9}
        ry={BALL_RADIUS * 0.5}
      />
      <circle class="pd-ball__body" cx={x} cy={y} r={BALL_RADIUS} />
      <ellipse
        class="pd-ball__shine"
        cx={x - BALL_RADIUS * 0.33}
        cy={y - BALL_RADIUS * 0.4}
        rx="1.1"
        ry="0.7"
      />
    </g>
  );
}
