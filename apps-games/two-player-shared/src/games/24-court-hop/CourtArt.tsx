import type { Seat } from "@web-games/two-player-core";
import type { Ball } from "@web-games/two-player-core/games/24-court-hop";
import {
  BALL_RADIUS,
  COURT_LENGTH,
  NET_HEIGHT,
  NET_X,
  SLAB_HALF_H,
} from "@web-games/two-player-core/games/24-court-hop";
import {
  type CourtFrame,
  liftOf,
  recoveryShare,
  SEAT_COLOUR,
  seatX,
  seatY,
  streakOf,
} from "./court";

const CROWD = ["#ff6b57", "#4f9dff", "#ffd166", "#7fe3cb", "#b9a6f7"] as const;

/** Hills, a three-row stand full of spectators and a fence with flags behind the court. */
function Stands({ left, wide, ground }: { left: number; wide: number; ground: number }) {
  const top = ground - 36;
  const seats = Math.ceil(wide / 7);
  return (
    <g data-testid="court-stands" opacity="0.5">
      <path
        class="court-hill"
        d={`M ${left} ${top + 2} q 30 -20 62 -4 q 34 -22 72 -2 q 20 -10 ${wide - 134} -2 V ${ground} H ${left} Z`}
      />
      <rect class="court-stand" x={left} y={top} width={wide} height="27" />
      {[0, 1, 2].map((row) => (
        <g key={row}>
          {Array.from({ length: seats }, (_, i) => {
            const x = left + i * 7 + (row % 2 === 0 ? 2 : 5.5);
            const y = top + 6 + row * 8.5;
            return (
              <g key={i}>
                <rect
                  x={x - 2.4}
                  y={y}
                  width="4.8"
                  height="4.5"
                  rx="2"
                  fill={CROWD[(i * 3 + row) % CROWD.length]}
                />
                <circle class="court-face" cx={x} cy={y - 1.2} r="1.7" />
              </g>
            );
          })}
        </g>
      ))}
      <rect class="court-fence" x={left} y={ground - 9} width={wide} height="9" />
      <line class="court-rail" x1={left} y1={ground - 9} x2={left + wide} y2={ground - 9} />
      {Array.from({ length: Math.ceil(wide / 16) }, (_, i) => (
        <path
          key={i}
          d={`M ${left + i * 16 + 4} ${ground - 8} h 8 l -4 5 Z`}
          fill={CROWD[i % CROWD.length]}
        />
      ))}
    </g>
  );
}

/** The court once: sky, stands, clay, chalk lines, a striped net post. Nothing in it reads as text. */
export function CourtScene({ frame, seat }: { frame: CourtFrame; seat: Seat }) {
  const { ground, high } = frame;
  const left = -(frame.wide - COURT_LENGTH) / 2;
  const net = seatX(seat, NET_X);
  const stripes = Array.from({ length: 6 }, (_, i) => i);
  return (
    <g>
      <rect class="court-sky" x={left} y="0" width={frame.wide} height={ground} />
      <ellipse class="court-cloud" cx="34" cy={ground * 0.3} rx="14" ry="3.2" />
      <ellipse class="court-cloud" cx="122" cy={ground * 0.18} rx="11" ry="2.6" />
      <circle class="court-sun" cx="134" cy={ground * 0.14} r="8" />
      <Stands left={left} wide={frame.wide} ground={ground} />
      <rect class="court-grass" x={left} y={ground} width={frame.wide} height={high - ground} />
      <rect
        class="court-grass court-grass--light"
        x={left}
        y={ground}
        width={frame.wide}
        height="5"
      />
      <rect class="court-clay" x="0" y={ground} width={COURT_LENGTH} height="12" />
      <line class="court-chalk" x1="0" y1={ground + 1.5} x2={COURT_LENGTH} y2={ground + 1.5} />
      <line class="court-chalk" x1="0" y1={ground + 1.5} x2="0" y2={ground + 12} />
      <line
        class="court-chalk"
        x1={COURT_LENGTH}
        y1={ground + 1.5}
        x2={COURT_LENGTH}
        y2={ground + 12}
      />
      <line class="court-chalk" x1={net} y1={ground + 1.5} x2={net} y2={ground + 12} />
      <rect
        class="court-mine"
        x="0"
        y="0"
        width={COURT_LENGTH / 2}
        height={ground}
        style={{ fill: SEAT_COLOUR[seat] }}
      />
      <line class="court-post" x1={net} y1={ground} x2={net} y2={ground - NET_HEIGHT} />
      {stripes.map((i) => (
        <rect
          key={i}
          class={i % 2 === 0 ? "court-net court-net--a" : "court-net court-net--b"}
          x={net - 0.7}
          y={ground - NET_HEIGHT + (i * NET_HEIGHT) / 6}
          width="1.4"
          height={NET_HEIGHT / 6}
        />
      ))}
      <circle class="court-knob" cx={net} cy={ground - NET_HEIGHT - 0.6} r="1.5" />
    </g>
  );
}

interface HopperProps {
  seat: Seat;
  /** The seat this one is drawn for: its own end is the left end. */
  viewer: Seat;
  px: number;
  racket: number;
  recover: number;
  frame: CourtFrame;
  testId: string;
}

/**
 * A round hopper in a seat colour with stubby legs, and a wide oval racket held out toward the net.
 * The strings are brighter at the centre, the sweet spot; the racket rises with the jump.
 */
export function Hopper({ seat, viewer, px, racket, recover, frame, testId }: HopperProps) {
  const x = seatX(viewer, px);
  const dir = viewer === seat ? 1 : -1;
  const lift = liftOf(racket);
  const feet = seatY(frame, lift);
  const body = feet - 5.4;
  const head = seatY(frame, racket);
  const rx = x + dir * 6.5;
  const ready = recoveryShare(recover);
  const tuck = Math.min(2.2, lift / 6);
  return (
    <g data-testid={testId} data-x={x.toFixed(2)} data-lift={lift.toFixed(2)} data-racket={racket}>
      <ellipse
        class="court-shadow"
        cx={x}
        cy={frame.ground + 1.2}
        rx={5.2 - Math.min(2, lift / 12)}
        ry="1.1"
      />
      {recover > 0 ? (
        <circle
          class="court-ring"
          data-testid={`${testId}-ring`}
          cx={x}
          cy={frame.ground - 3}
          r="9"
          pathLength="100"
          style={{ stroke: SEAT_COLOUR[seat] }}
          stroke-dasharray={`${(ready * 100).toFixed(1)} 100`}
        />
      ) : null}
      <line class="court-leg" x1={x - 2.2} y1={feet - 1} x2={x - 2.6} y2={feet + tuck - 2.2} />
      <line class="court-leg" x1={x + 2.2} y1={feet - 1} x2={x + 2.6} y2={feet + tuck - 2.2} />
      <ellipse
        class="court-shoe"
        cx={x - 2.6 + dir * 0.6}
        cy={feet + tuck - 1.6}
        rx="2.2"
        ry="1.3"
      />
      <ellipse
        class="court-shoe"
        cx={x + 2.6 + dir * 0.6}
        cy={feet + tuck - 1.6}
        rx="2.2"
        ry="1.3"
      />
      <circle class="court-body" cx={x} cy={body} r="5.4" style={{ fill: SEAT_COLOUR[seat] }} />
      <ellipse class="court-belly" cx={x - dir * 1} cy={body + 1.6} rx="3" ry="2.4" />
      <circle class="court-eye" cx={x + dir * 2.4} cy={body - 1.4} r="1.5" />
      <circle class="court-pupil" cx={x + dir * 2.9} cy={body - 1.4} r="0.7" />
      <path class="court-band" d={`M ${x - 4.6} ${body - 2.9} q 4.6 -2.4 9.2 0`} />
      <path
        class="court-mouth"
        d={`M ${x + dir * 1.2} ${body + 1.3} q ${dir * 1.4} 1.2 ${dir * 2.8} 0`}
      />
      <line class="court-arm" x1={x + dir * 3.6} y1={body + 1} x2={rx} y2={head - 3.2} />
      <g class="court-racket" data-testid={`${testId}-racket`}>
        <ellipse class="court-frame" cx={rx} cy={head} rx="3.2" ry={SLAB_HALF_H} />
        <ellipse class="court-strings" cx={rx} cy={head} rx="2.4" ry={SLAB_HALF_H - 0.9} />
        <rect class="court-sweet" x={rx - 2.4} y={head - 3.1} width="4.8" height="6.2" rx="2.2" />
        <line class="court-grid" x1={rx - 2.4} y1={head} x2={rx + 2.4} y2={head} />
        <line class="court-grid" x1={rx} y1={head - 8} x2={rx} y2={head + 8} />
      </g>
    </g>
  );
}

interface BallProps {
  ball: Ball;
  seat: Seat;
  frame: CourtFrame;
  streak: boolean;
}

/** A round fuzzy ball with a curved seam, a ground shadow and, when motion is allowed, a streak. */
export function BallArt({ ball, seat, frame, streak }: BallProps) {
  const x = seatX(seat, ball.x);
  const y = seatY(frame, ball.y);
  const trail = streak ? streakOf(ball.vx, ball.vy) : { x: 0, y: 0 };
  const sign = seat === "p1" ? 1 : -1;
  const height = Math.max(0, ball.y);
  return (
    <g data-testid={`court-ball-${seat}`} data-x={x.toFixed(2)} data-y={ball.y.toFixed(2)}>
      <ellipse
        class="court-shadow"
        cx={x}
        cy={frame.ground + 1.2}
        rx={Math.max(1.2, 3 - height / 30)}
        ry="0.8"
      />
      {trail.x !== 0 || trail.y !== 0 ? (
        <line
          class="court-streak"
          x1={x}
          y1={y}
          x2={x - trail.x * sign}
          y2={y + trail.y}
          stroke-width={BALL_RADIUS * 1.5}
        />
      ) : null}
      <circle class="court-ball" cx={x} cy={y} r={BALL_RADIUS} />
      <path
        class="court-seam"
        d={`M ${x - 1.6} ${y - 1.4} Q ${x} ${y + 0.4} ${x - 1.6} ${y + 1.8} M ${x + 1.6} ${y - 1.8} Q ${x} ${y - 0.2} ${x + 1.6} ${y + 1.4}`}
      />
    </g>
  );
}
