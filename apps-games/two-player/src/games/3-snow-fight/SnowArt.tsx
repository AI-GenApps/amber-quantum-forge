import type { Point } from "@web-games/two-player-core";
import type { MarkView, SnowView } from "@web-games/two-player-core/games/3-snow-fight";
import { ARENA_WIDTH } from "@web-games/two-player-core/games/3-snow-fight";
import {
  ARENA_Y,
  BLEED,
  groundEdge,
  groundPath,
  healthShare,
  hillPath,
  RING,
  STAGE,
} from "./scene";

const FAR_HILLS = hillPath(45, 4, 9, 0.6);
const NEAR_HILLS = hillPath(55, 3, 6, 2.1);

const CLOUDS: readonly (readonly [number, number, number])[] = [
  [18, 8, 1],
  [62, 14, 0.8],
  [86, 7, 0.6],
];

/** Pale winter sky with soft cloud puffs and rolling white and ice-blue hills. */
export function Backdrop({ id, still }: { id: string; still: boolean }) {
  return (
    <g class="sf-backdrop">
      <defs>
        <linearGradient id={`sf-sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#78b8e4" />
          <stop offset="1" stop-color="#d3eaf7" />
        </linearGradient>
      </defs>
      <rect
        x={-BLEED}
        y="0"
        width={ARENA_WIDTH + BLEED * 2}
        height={STAGE.height}
        fill={`url(#sf-sky-${id})`}
      />
      {CLOUDS.map(([x, y, size]) => (
        <g
          key={`${x}-${y}`}
          class={still ? "sf-cloud" : "sf-cloud sf-cloud--drift"}
          transform={`translate(${x} ${ARENA_Y + y}) scale(${size})`}
        >
          <ellipse cx="0" cy="0" rx="8" ry="2.6" />
          <circle cx="-2.5" cy="-1.6" r="2.8" />
          <circle cx="2.4" cy="-2" r="3.3" />
        </g>
      ))}
      <path class="sf-hills sf-hills--far" d={FAR_HILLS} />
      <path class="sf-hills sf-hills--near" d={NEAR_HILLS} />
    </g>
  );
}

/** The snow itself, drawn from the surface the ball rolls on, with the rolled mound. */
export function Snow({ view }: { view: SnowView }) {
  return (
    <g class="sf-snow" data-testid="snow">
      <path class="sf-snow__fill" d={groundPath(view)} />
      <path class="sf-snow__edge" d={groundEdge(view)} />
      <ellipse
        class="sf-snow__shade"
        cx={view.frame.mound.center}
        cy={ARENA_Y + view.frame.ownY + 3}
        rx={view.frame.mound.halfWidth * 0.8}
        ry="1.1"
      />
    </g>
  );
}

/** A small crater where a ball landed; it stays for the round. */
export function LandingMark({ mark }: { mark: MarkView }) {
  return (
    <g
      transform={`translate(${mark.x} ${ARENA_Y + mark.y})`}
      class={`sf-mark sf-mark--${mark.byYou ? "own" : "rival"}`}
    >
      <ellipse class="sf-mark__dent" cx="0" cy="0.2" rx="1.7" ry="0.6" />
      <ellipse class="sf-mark__rim" cx="0" cy="-0.2" rx="1.2" ry="0.35" />
    </g>
  );
}

interface FaceProps {
  x: number;
  y: number;
  r: number;
}

/** A round face under a woolly hat, drawn in the seat colour (set by the `.sf-tone` ancestor). */
export function Face({ x, y, r }: FaceProps) {
  return (
    <g class="sf-face" transform={`translate(${x} ${y})`}>
      <circle class="sf-face__skin" r={r} />
      <path class="sf-face__hat" d={`M ${-r} ${-r * 0.1} A ${r} ${r} 0 0 1 ${r} ${-r * 0.1} Z`} />
      <rect
        class="sf-face__brim"
        x={-r * 1.05}
        y={-r * 0.3}
        width={r * 2.1}
        height={r * 0.4}
        rx={r * 0.2}
      />
      <circle class="sf-face__bobble" cy={-r * 1.1} r={r * 0.3} />
      <circle class="sf-face__eye" cx={-r * 0.38} cy={r * 0.3} r={r * 0.12} />
      <circle class="sf-face__eye" cx={r * 0.38} cy={r * 0.3} r={r * 0.12} />
    </g>
  );
}

export interface HealthBarProps {
  health: number;
  /** The bar sits at the left (own) or right (rival) of the strip. */
  side: "own" | "rival";
  testId: string;
}

const BAR = { own: { x: 8, width: 33 }, rival: { x: 59, width: 33 } } as const;

/** A rounded capsule that drains toward its face badge. */
export function HealthBar({ health, side, testId }: HealthBarProps) {
  const { x, width } = BAR[side];
  const fill = width * healthShare(health);
  const badgeX = side === "own" ? 5 : STAGE.width - 5;
  return (
    <g class={`sf-hp sf-hp--${side} sf-tone--${side}`} data-testid={testId} data-health={health}>
      <rect class="sf-hp__track" x={x} y="2" width={width} height="7" rx="3.5" />
      {fill > 0 ? (
        <rect
          class="sf-hp__fill"
          x={side === "own" ? x : x + width - fill}
          y="2"
          width={fill}
          height="7"
          rx="3.5"
        />
      ) : null}
      <text class="sf-hp__num" x={x + width / 2} y="7.4" text-anchor="middle">
        {Math.max(0, health)}
      </text>
      <circle class="sf-hp__badge" cx={badgeX} cy="5.5" r="5" />
      <Face x={badgeX} y={5.8} r={3.3} />
    </g>
  );
}

export interface ThrowerProps {
  /** Base of the thrower, in the arena frame. */
  at: Point;
  /** +1 looks right (own), -1 looks left (rival). */
  facing: 1 | -1;
  side: "own" | "rival";
  /** Knocked out: lying back in the snow. */
  down: boolean;
  /** Changes with every throw so the hit wobble plays again. */
  wobbleKey: number | null;
  still: boolean;
  testId: string;
}

/** A round-headed thrower in a woolly hat and a scarf in its seat colour, with a round mitten. */
export function Thrower({ at, facing, side, down, wobbleKey, still, testId }: ThrowerProps) {
  const wobble = wobbleKey !== null && !still && !down;
  return (
    <g
      class={`sf-thrower sf-tone--${side}${down ? " sf-thrower--down" : ""}`}
      data-testid={testId}
      data-down={down ? "true" : "false"}
      transform={`translate(${at.x} ${ARENA_Y + at.y}) scale(${facing} 1)`}
    >
      <ellipse class="sf-thrower__shadow" cx="0" cy="0.2" rx="4.8" ry="1.1" />
      <g
        key={wobbleKey ?? "rest"}
        class={wobble ? "sf-thrower__body sf-thrower__body--hit" : "sf-thrower__body"}
        transform={down ? "rotate(-78)" : undefined}
      >
        <circle class="sf-thrower__coat" cx="0" cy="-3.6" r="3.9" />
        <path class="sf-thrower__tail" d="M -2.6 -6.2 L -5.2 -4.2 L -3.2 -3.4 Z" />
        <ellipse class="sf-thrower__scarf" cx="0" cy="-6.9" rx="3.3" ry="1.1" />
        <Face x={0} y={-9.4} r={2.9} />
      </g>
    </g>
  );
}

/** A ring around the thrower that fills with power; grey when it is not this seat's turn. */
export function PullRing({ at, power, live }: { at: Point; power: number; live: boolean }) {
  const circumference = 2 * Math.PI * RING.r;
  return (
    <g
      class={`sf-ring${live ? " sf-ring--live" : ""}${power >= 1 ? " sf-ring--full" : ""}`}
      data-testid="pull-ring"
      data-power={power.toFixed(2)}
      transform={`translate(${at.x} ${ARENA_Y + at.y + RING.y})`}
    >
      <circle class="sf-ring__track" r={RING.r} />
      <circle
        class="sf-ring__arc"
        r="8.5"
        stroke-dasharray={`${power * circumference} ${circumference}`}
        transform="rotate(-90)"
      />
    </g>
  );
}

const FLAKES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/** The burst of snow where a ball landed: bigger on a direct hit. */
export function Flurry({ at, big, still }: { at: Point; big: boolean; still: boolean }) {
  return (
    <g
      class={`sf-flurry${big ? " sf-flurry--big" : ""}${still ? " sf-flurry--still" : ""}`}
      data-testid="flurry"
      transform={`translate(${at.x} ${ARENA_Y + at.y})`}
    >
      {FLAKES.map((deg) => (
        <circle
          key={deg}
          class="sf-flake"
          cx="0"
          cy="0"
          r={big ? 0.9 : 0.6}
          style={{ "--sf-a": `${deg}deg` }}
        />
      ))}
    </g>
  );
}
