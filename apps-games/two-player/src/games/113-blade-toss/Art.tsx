import type { Point, Seat } from "@web-games/two-player-core";
import {
  type BladeView,
  BULL_RADIUS,
  LENGTH,
  TARGET_POINTS,
  TARGET_RADIUS,
  WIDTH,
} from "@web-games/two-player-core/games/113-blade-toss";

/** The plum floor with faint wood-grain bands, a pale edge and a dashed centre line. */
export function Floor() {
  const bands = Array.from({ length: 14 }, (_, i) => i);
  return (
    <g data-testid="field">
      <rect x="-300" y="-300" width="700" height="800" class="bt-void" />
      <rect x="-1.6" y="-1.6" width={WIDTH + 3.2} height={LENGTH + 3.2} rx="6" class="bt-rim" />
      <rect x="0" y="0" width={WIDTH} height={LENGTH} rx="4.5" class="bt-floor" />
      {bands.map((i) => (
        <rect
          key={i}
          x="0"
          y={i * (LENGTH / 14) + 4}
          width={WIDTH}
          height={LENGTH / 28}
          class="bt-grain"
        />
      ))}
      <line x1="5" y1={LENGTH / 2} x2={WIDTH - 5} y2={LENGTH / 2} class="bt-centre" />
    </g>
  );
}

/** A round target: a soft shadow, an outer ring in its owner's colour, a white ring and a bull. */
export function Target({ at, owner }: { at: Point; owner: Seat }) {
  return (
    <g
      transform={`translate(${at.x} ${at.y})`}
      class={`bt-target bt-target--${owner}`}
      data-testid={`target-${owner}`}
      data-x={at.x.toFixed(1)}
      data-y={at.y.toFixed(1)}
    >
      <circle cy="1.6" r={TARGET_RADIUS + 0.4} class="bt-target__shadow" />
      <circle r={TARGET_RADIUS} class="bt-target__outer" />
      <circle r={TARGET_RADIUS * 0.68} class="bt-target__mid" />
      <circle r={TARGET_RADIUS * 0.44} class="bt-target__outer" />
      <circle r={BULL_RADIUS} class="bt-target__bull" />
    </g>
  );
}

const unit = (from: Point, to: Point): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return length === 0
    ? { x: 0, y: -1 }
    : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

/** A short broad blade, a fuller line and a cross-guard at the tail, tip first. */
export function Blade({
  blade,
  owner,
  testId,
  wobble,
  streak,
}: {
  blade: BladeView;
  owner: Seat;
  testId: string;
  /** A blade stuck in a target wobbles a little. */
  wobble: boolean;
  /** Motion streak behind a flying blade. */
  streak: boolean;
}) {
  const { tip, tail } = blade;
  const u = unit(tail, tip);
  const n = { x: -u.y, y: u.x };
  const at = (along: number, across: number): string =>
    `${(tail.x + u.x * along + n.x * across).toFixed(2)},${(tail.y + u.y * along + n.y * across).toFixed(2)}`;
  const length = Math.hypot(tip.x - tail.x, tip.y - tail.y);
  const body = [
    at(1.4, 2.1),
    at(length - 4, 1.8),
    at(length, 0),
    at(length - 4, -1.8),
    at(1.4, -2.1),
  ];
  const speed = Math.hypot(blade.vx, blade.vy);
  const back = Math.min(20, speed * 0.14);
  return (
    <g
      class={`bt-blade bt-blade--${owner} bt-blade--${blade.mode}${wobble && blade.mode === "stuck" ? " bt-blade--wobble" : ""}`}
      data-testid={testId}
      data-mode={blade.mode}
      data-x={tip.x.toFixed(1)}
      data-y={tip.y.toFixed(1)}
      style={{ transformOrigin: `${tip.x}px ${tip.y}px` }}
    >
      {streak && blade.mode === "flight" && back > 2 ? (
        <line
          x1={tail.x}
          y1={tail.y}
          x2={tail.x - u.x * back}
          y2={tail.y - u.y * back}
          class="bt-streak"
        />
      ) : null}
      <polygon points={body.join(" ")} class="bt-blade__steel" />
      <line
        x1={tail.x + u.x * 2.4}
        y1={tail.y + u.y * 2.4}
        x2={tail.x + u.x * (length - 4.5)}
        y2={tail.y + u.y * (length - 4.5)}
        class="bt-blade__fuller"
      />
      <line
        x1={tail.x + n.x * 3.6}
        y1={tail.y + n.y * 3.6}
        x2={tail.x - n.x * 3.6}
        y2={tail.y - n.y * 3.6}
        class="bt-blade__guard"
      />
    </g>
  );
}

/**
 * The sword in hand: a grip from the hand to the guard, the wide cross-guard that parries, and a
 * short blade beyond it. `ring` is the speed ring round the hilt, 0 to 1.
 */
export function Held({
  hand,
  guard,
  owner,
  ring,
  reload,
  live,
  testId,
}: {
  hand: Point;
  guard: { x1: number; x2: number; y: number } | null;
  owner: Seat;
  ring: number;
  /** 0 to 1: how far the empty hand is from having its blade back. */
  reload: number;
  live: boolean;
  testId: string;
}) {
  const radius = 6.6;
  /** Which way the blade points: toward the rival's end, which is up for the seat's own sword. */
  const s = guard && guard.y > hand.y ? 1 : -1;
  const circumference = 2 * Math.PI * radius;
  return (
    <g
      class={`bt-held bt-held--${owner}${live ? " bt-held--live" : ""}`}
      data-testid={testId}
      data-x={hand.x.toFixed(1)}
      data-armed={guard ? "true" : "false"}
    >
      {guard ? (
        <g
          data-testid={`${testId}-guard`}
          data-x1={guard.x1.toFixed(1)}
          data-x2={guard.x2.toFixed(1)}
        >
          <line x1={hand.x} y1={hand.y} x2={hand.x} y2={guard.y} class="bt-grip" />
          <polygon
            points={`${hand.x - 2.4},${guard.y + s} ${hand.x + 2.4},${guard.y + s} ${hand.x + 1.2},${guard.y + s * 12} ${hand.x},${guard.y + s * 13.4} ${hand.x - 1.2},${guard.y + s * 12}`}
            class="bt-blade__steel"
          />
          <line x1={guard.x1} y1={guard.y} x2={guard.x2} y2={guard.y} class="bt-guard" />
          <circle cx={guard.x1} cy={guard.y} r="1.6" class="bt-guard__cap" />
          <circle cx={guard.x2} cy={guard.y} r="1.6" class="bt-guard__cap" />
        </g>
      ) : (
        <circle
          cx={hand.x}
          cy={hand.y}
          r={radius}
          class="bt-reload"
          data-testid={`${testId}-empty`}
        >
          <title>Blade away</title>
        </circle>
      )}
      <circle cx={hand.x} cy={hand.y} r="3" class="bt-pommel" />
      <circle
        cx={hand.x}
        cy={hand.y}
        r={radius}
        transform={`rotate(-90 ${hand.x} ${hand.y})`}
        class="bt-ring"
        data-testid={`${testId}-ring`}
        data-fill={(guard ? ring : reload).toFixed(2)}
        stroke-dasharray={`${(guard ? ring : reload) * circumference} ${circumference}`}
      />
    </g>
  );
}

/** Five pips for a seat's points toward the target score. */
export function Pips({ owner, points, id }: { owner: Seat; points: number; id: string }) {
  return (
    <span class={`bt-pips bt-pips--${owner}`} data-testid={id} data-points={points}>
      {Array.from({ length: TARGET_POINTS }, (_, i) => (
        <i key={i} class={i < points ? "bt-pip bt-pip--on" : "bt-pip"} />
      ))}
    </span>
  );
}
