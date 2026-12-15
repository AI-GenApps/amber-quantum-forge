import {
  BALL_R,
  HOOP_X,
  RIM_LEFT,
  RIM_R,
  RIM_RIGHT,
  RIM_Y,
  type Side,
  TANK_H,
  TANK_W,
  type TankView,
} from "@web-games/two-player-core/games/85-flow-hoops";
import { age, type Disc, type Fx, streakPath, streakX } from "./layout";

const STREAKS = [
  { x: 8, y: 14 },
  { x: 62, y: 22 },
  { x: 30, y: 46 },
  { x: 80, y: 54 },
  { x: 14, y: 66 },
  { x: 52, y: 72 },
];

const BUBBLES = [
  { x: 12, y: 60, r: 1.2 },
  { x: 86, y: 40, r: 1.6 },
  { x: 24, y: 28, r: 1 },
  { x: 72, y: 70, r: 1.3 },
];

const wave = (y: number, amp: number): string => {
  let d = `M2 ${y}`;
  for (let i = 0; i < 8; i += 1) {
    d += `Q${(2 + (i + 0.5) * 12).toFixed(1)} ${y + (i % 2 === 0 ? -amp : amp)} ${(2 + (i + 1) * 12).toFixed(1)} ${y}`;
  }
  return d;
};

/** The hoop: a gold rim with two round ends and a mesh net that hangs toward the seat. */
export function Hoop() {
  return (
    <g class="fh-hoop">
      <path
        class="fh-net"
        d={`M${RIM_LEFT} ${RIM_Y}L${RIM_LEFT + 3.5} ${RIM_Y + 11}H${RIM_RIGHT - 3.5}L${RIM_RIGHT} ${RIM_Y}`}
      />
      {[0.25, 0.5, 0.75].map((n) => (
        <path
          key={n}
          class="fh-net__mesh"
          d={`M${(RIM_LEFT + (RIM_RIGHT - RIM_LEFT) * n).toFixed(2)} ${RIM_Y}L${(RIM_LEFT + 3.5 + (RIM_RIGHT - RIM_LEFT - 7) * n).toFixed(2)} ${RIM_Y + 11}`}
        />
      ))}
      {[3.6, 7.2].map((dy) => (
        <path
          key={dy}
          class="fh-net__mesh"
          d={`M${RIM_LEFT + dy * 0.32} ${RIM_Y + dy}Q${HOOP_X} ${RIM_Y + dy + 1.6} ${RIM_RIGHT - dy * 0.32} ${RIM_Y + dy}`}
        />
      ))}
      <line class="fh-rim" x1={RIM_LEFT} y1={RIM_Y} x2={RIM_RIGHT} y2={RIM_Y} />
      <circle class="fh-rim__end" cx={RIM_LEFT} cy={RIM_Y} r={RIM_R} />
      <circle class="fh-rim__end" cx={RIM_RIGHT} cy={RIM_Y} r={RIM_R} />
    </g>
  );
}

/** A glossy ball in the seat colour with a bright dot. */
export function Ball({
  x,
  y,
  r = BALL_R,
  colour,
  vx = 0,
  testId,
}: {
  x: number;
  y: number;
  r?: number;
  colour: string;
  /** Sideways speed, only published as data for tests and tools. */
  vx?: number;
  testId?: string;
}) {
  return (
    <g
      class="fh-ball"
      data-testid={testId}
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      data-vx={vx.toFixed(2)}
    >
      <circle class="fh-ball__body" cx={x} cy={y} r={r} style={{ fill: colour }} />
      <circle class="fh-ball__shade" cx={x + r * 0.25} cy={y + r * 0.3} r={r * 0.7} />
      <circle class="fh-ball__dot" cx={x - r * 0.35} cy={y - r * 0.4} r={r * 0.28} />
    </g>
  );
}

/**
 * One tank in its own units (100 by 80): glass frame, water with wave lines, flow streaks that
 * drift with the current, the hoop, the active ball and any ripples and splashes.
 */
export function Tank({
  tank,
  current,
  colour,
  tick,
  motion,
  effects,
  ids,
  testId,
}: {
  tank: TankView;
  current: number;
  colour: string;
  tick: number;
  motion: boolean;
  effects: readonly Fx[];
  /** Unique id stem so two tanks in one page do not share a gradient. */
  ids: string;
  testId: string;
}) {
  const flow = motion ? tick : 0;
  return (
    <g class="fh-tank" data-testid={testId} data-current={current}>
      <defs>
        <linearGradient id={`fh-water-${ids}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9eeaf0" />
          <stop offset="1" stop-color="#2fa7cf" />
        </linearGradient>
      </defs>
      <rect
        class="fh-water"
        x="0"
        y="0"
        width={TANK_W}
        height={TANK_H}
        rx="6"
        style={{ fill: `url(#fh-water-${ids})` }}
      />
      <path class="fh-wave" d={wave(5, 1.1)} />
      <path class="fh-wave fh-wave--b" d={wave(10, 0.8)} />
      {BUBBLES.map((b, i) => (
        <circle
          key={i}
          class="fh-bubble"
          cx={b.x}
          cy={motion ? b.y - ((tick * 0.06 + i * 9) % 50) : b.y}
          r={b.r}
        />
      ))}
      <g class="fh-streaks">
        {STREAKS.map((s, i) => (
          <path
            key={i}
            class="fh-streak"
            d={streakPath(streakX(s.x, current, flow), s.y, current)}
          />
        ))}
      </g>
      <Hoop />
      {tank.ball ? (
        <Ball
          x={tank.ball.x}
          y={tank.ball.y}
          vx={tank.ball.vx}
          colour={colour}
          testId={`${testId}-ball`}
        />
      ) : null}
      {effects.map((fx, i) => {
        const t = motion ? age(fx, tick) : 0.35;
        if (fx.kind === "ripple") {
          return (
            <circle
              key={`${fx.born}-${i}`}
              class="fh-ripple"
              data-testid={`${testId}-ripple`}
              cx={fx.x}
              cy={fx.y}
              r={BALL_R + t * 9}
              style={{ opacity: 0.8 - t * 0.8 }}
            />
          );
        }
        return (
          <g key={`${fx.born}-${i}`} class="fh-splash" data-testid={`${testId}-splash`}>
            {[0, 1, 2, 3, 4, 5].map((n) => {
              const angle = -Math.PI + ((n + 0.5) / 6) * Math.PI;
              const out = 3 + t * 11;
              return (
                <circle
                  key={n}
                  class="fh-splash__drop"
                  cx={fx.x + Math.cos(angle) * out}
                  cy={fx.y + Math.sin(angle) * out + t * t * 7}
                  r={1.5 - t * 0.9}
                  style={{ opacity: 1 - t * 0.7 }}
                />
              );
            })}
          </g>
        );
      })}
      <rect class="fh-glass" x="0" y="0" width={TANK_W} height={TANK_H} rx="6" />
      <path class="fh-glass__shine" d="M6 10V30" />
    </g>
  );
}

/**
 * A big round push button in the seat colour. The arrow shows where the push sends the ball:
 * the left button goes up and to the right, the right button up and to the left.
 */
export function PushButton({
  side,
  disc,
  colour,
  down,
  testId,
}: {
  side: Side;
  disc: Disc;
  colour: string;
  down: boolean;
  testId: string;
}) {
  const dir = side === "left" ? 1 : -1;
  const r = disc.r;
  const k = r / 24;
  return (
    <g
      class={down ? "fh-btn fh-btn--down" : "fh-btn"}
      data-testid={testId}
      data-side={side}
      data-down={down ? "true" : "false"}
      transform={`translate(${disc.cx} ${disc.cy + (down ? 3 : 0)})`}
    >
      <circle class="fh-btn__base" cy="4" r={r} />
      <circle class="fh-btn__face" r={r} style={{ fill: colour }} />
      <circle class="fh-btn__inner" r={r * 0.78} />
      <g transform={`scale(${k.toFixed(3)})`}>
        <path
          class="fh-btn__arrow"
          d={`M${-9 * dir} 9L${8 * dir} -8M${8 * dir} -8H0M${8 * dir} -8V0`}
        />
      </g>
    </g>
  );
}
