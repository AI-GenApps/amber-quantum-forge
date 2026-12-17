import type { Point } from "@web-games/two-player-core";
import {
  COMET_RADIUS,
  type CometView,
  HOLE_RADIUS,
  type Mover,
  PULL_RANGE,
  type StarView,
} from "@web-games/two-player-core/games/107-star-catcher";
import {
  DIAMONDS,
  diamondAt,
  diamondPath,
  type FieldFrame,
  starPath,
  stunProgress,
  tailPath,
} from "./field";

const TONES = ["#a7a9e8", "#d8d2ff", "#7f83d6"] as const;

/** Deep indigo space, a soft wall line round the field and a scatter of small drifting diamonds. */
export function Space({ frame, tick, still }: { frame: FieldFrame; tick: number; still: boolean }) {
  return (
    <g>
      <rect
        class="star-space"
        x={frame.left}
        y={frame.top}
        width={frame.wide}
        height={frame.high}
      />
      <rect class="star-field" x="0" y="0" width="100" height="160" rx="3" />
      <g class="star-diamonds">
        {DIAMONDS.map((diamond, index) => (
          <path
            key={index}
            d={diamondPath(diamondAt(diamond, frame, tick, still), diamond.size)}
            style={{ fill: TONES[diamond.tone] ?? TONES[0] }}
          />
        ))}
      </g>
      <rect class="star-wall" x="0" y="0" width="100" height="160" rx="3" />
    </g>
  );
}

/** A dark disc with a violet accretion ring and a slow swirl; a faint ring marks its pull. */
export function BlackHole({
  hole,
  tick,
  spin,
  testId,
}: {
  hole: Mover;
  tick: number;
  spin: boolean;
  testId: string;
}) {
  const turn = spin ? (tick * 2.4) % 360 : 0;
  return (
    <g data-testid={testId} data-x={hole.x.toFixed(2)} data-y={hole.y.toFixed(2)}>
      <circle class="star-pull" cx={hole.x} cy={hole.y} r={PULL_RANGE} />
      <circle class="star-ring" cx={hole.x} cy={hole.y} r={HOLE_RADIUS + 1.6} />
      <g transform={`rotate(${turn} ${hole.x} ${hole.y})`}>
        <path
          class="star-swirl"
          d={`M${hole.x + HOLE_RADIUS + 1.6} ${hole.y}A${HOLE_RADIUS + 1.6} ${HOLE_RADIUS + 1.6} 0 0 1 ${hole.x} ${hole.y + HOLE_RADIUS + 1.6}`}
        />
        <path
          class="star-swirl star-swirl--b"
          d={`M${hole.x - HOLE_RADIUS - 1.6} ${hole.y}A${HOLE_RADIUS + 1.6} ${HOLE_RADIUS + 1.6} 0 0 1 ${hole.x} ${hole.y - HOLE_RADIUS - 1.6}`}
        />
      </g>
      <circle class="star-hole" cx={hole.x} cy={hole.y} r={HOLE_RADIUS} />
    </g>
  );
}

/** The one star: soft gold with a gentle pulse, a closing ring while it cannot be taken yet. */
export function GoldStar({
  star,
  tick,
  pulse,
  testId,
}: {
  star: StarView;
  tick: number;
  pulse: boolean;
  testId: string;
}) {
  const beat = pulse ? 1 + 0.09 * Math.sin(tick / 7) : 1;
  const ready = star.fade >= 1;
  return (
    <g
      data-testid={testId}
      data-x={star.x.toFixed(2)}
      data-y={star.y.toFixed(2)}
      data-fade={star.fade.toFixed(2)}
      data-ready={ready ? "true" : "false"}
      style={{ opacity: 0.25 + 0.75 * star.fade }}
    >
      {ready ? null : (
        <circle class="star-closing" cx={star.x} cy={star.y} r={4 + 8 * (1 - star.fade)} />
      )}
      <path class="star-gold" d={starPath(star.x, star.y, 5.2 * beat)} />
      <path class="star-gold-shine" d={starPath(star.x - 0.4, star.y - 0.5, 2.4 * beat, 1.1)} />
    </g>
  );
}

interface CometProps {
  comet: CometView;
  colour: string;
  testId: string;
  /** Show a trailing tail and the puffs; off for reduced motion's still picture. */
  motion: boolean;
  start: Point;
}

/** A small teardrop comet in a seat colour; while swallowed only a puff and a return marker show. */
export function Comet({ comet, colour, testId, motion, start }: CometProps) {
  const swallowed = comet.stun > 0;
  return (
    <g
      data-testid={testId}
      data-x={comet.x.toFixed(2)}
      data-y={comet.y.toFixed(2)}
      data-stun={comet.stun}
      data-immune={comet.immune}
      data-stars={comet.stars}
    >
      {swallowed ? (
        <g>
          <circle
            class="star-puff"
            cx={comet.x}
            cy={comet.y}
            r={4 + (motion ? stunProgress(comet.stun) * 10 : 5)}
            style={{ opacity: 0.5 * (1 - stunProgress(comet.stun)) }}
          />
          <circle class="star-return" cx={start.x} cy={start.y} r="6" style={{ stroke: colour }} />
          <circle
            class="star-return star-return--fill"
            cx={start.x}
            cy={start.y}
            r="6"
            pathLength="100"
            stroke-dasharray={`${(stunProgress(comet.stun) * 100).toFixed(1)} 100`}
            style={{ stroke: colour }}
          />
        </g>
      ) : (
        <g>
          <path
            class="star-tail"
            d={tailPath(comet.x, comet.y, comet.vx, comet.vy)}
            style={{ fill: colour }}
          />
          {comet.immune > 0 ? (
            <circle
              class={motion ? "star-immune star-immune--pulse" : "star-immune"}
              cx={comet.x}
              cy={comet.y}
              r={COMET_RADIUS + 2.4}
            />
          ) : null}
          <circle
            class="star-head"
            cx={comet.x}
            cy={comet.y}
            r={COMET_RADIUS}
            style={{ fill: colour }}
          />
          <circle class="star-head-shine" cx={comet.x - 1.2} cy={comet.y - 1.3} r="1.2" />
        </g>
      )}
    </g>
  );
}
