import {
  angleFromMarker,
  type CannonView,
  surfaceY,
} from "@web-games/two-player-core/games/25-cannon-duel";
import type { Ref } from "preact";
import { useMemo } from "preact/hooks";
import { ARENA_VIEW, FAR_HILLS, groundEdge, groundPath, radToDeg, STARS } from "./geometry";
import { text } from "./messages";

export interface ArenaProps {
  view: CannonView;
  reducedMotion: boolean;
  svgRef?: Ref<SVGSVGElement>;
}

const DEFAULT_ANGLE = Math.PI / 4;
const TRAIL_POINTS = 48;

/** Barrel angle of the cannon that is not shooting: where it aimed last, or a rest pose. */
const restAngle = (view: CannonView, own: boolean): number => {
  if (own) return view.lastOwn?.angle ?? DEFAULT_ANGLE;
  return view.last && !view.last.byYou ? view.last.angle : DEFAULT_ANGLE;
};

/** The angle a shooter's barrel shows: the live bar while aiming, the locked angle afterwards. */
const shooterAngle = (view: CannonView): number => {
  if (view.angle !== null) return view.angle;
  if (view.stage === "angle" && view.marker !== null) return angleFromMarker(view.marker);
  return DEFAULT_ANGLE;
};

interface CannonProps {
  x: number;
  y: number;
  angle: number;
  tone: "p1" | "p2";
  facing: 1 | -1;
  testId: string;
}

/** A round-wheeled cannon in the seat colour; `facing` -1 turns it to shoot left. */
function Cannon({ x, y, angle, tone, facing, testId }: CannonProps) {
  const deg = radToDeg(angle);
  return (
    <g class={`cd-cannon cd-cannon--${tone}`} data-testid={testId} data-angle={deg.toFixed(0)}>
      <g transform={`translate(${x} ${y}) scale(${facing} 1)`}>
        <g transform={`rotate(${-deg})`}>
          <rect x="-1" y="-1.4" width="7.4" height="2.8" rx="1.1" class="cd-cannon__barrel" />
          <rect x="5.2" y="-1.9" width="1.8" height="3.8" rx="0.8" class="cd-cannon__muzzle" />
        </g>
        <path d="M -3.4 2.6 Q 0 -3.4 3.4 2.6 Z" class="cd-cannon__body" />
        <circle cx="0" cy="0.9" r="2.7" class="cd-cannon__wheel" />
        <circle cx="0" cy="0.9" r="0.9" class="cd-cannon__hub" />
      </g>
    </g>
  );
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

function Burst({ x, y, still }: { x: number; y: number; still: boolean }) {
  return (
    <g
      class={`cd-burst${still ? " cd-burst--still" : ""}`}
      transform={`translate(${x} ${y})`}
      data-testid="burst"
    >
      <circle r="5" class="cd-burst__glow" />
      {RAYS.map((deg) => (
        <line
          key={deg}
          x1="0"
          y1="-4"
          x2="0"
          y2={deg % 90 === 0 ? -10 : -8}
          transform={`rotate(${deg})`}
          class={deg % 90 === 0 ? "cd-burst__ray cd-burst__ray--long" : "cd-burst__ray"}
        />
      ))}
    </g>
  );
}

/**
 * The whole arena, upright in the seat's own frame: own cannon on the left, rival on the right, the
 * ridge between them, craters from earlier misses, the shell in flight and a burst on a hit.
 */
export function Arena({ view, reducedMotion, svgRef }: ArenaProps) {
  const { ridge } = view;
  const { center, height, halfWidth } = ridge;
  const shape = useMemo(() => {
    const fixed = { center, height, halfWidth };
    return { ground: groundPath(fixed), edge: groundEdge(fixed) };
  }, [center, height, halfWidth]);
  const { ground, edge } = shape;
  const rival = view.you === "p1" ? "p2" : "p1";
  const youShoot = view.turn === view.you;
  const ownAngle = youShoot ? shooterAngle(view) : restAngle(view, true);
  const rivalAngle = youShoot ? restAngle(view, false) : shooterAngle(view);
  const trail = view.trail.slice(-TRAIL_POINTS);
  const hitAt = view.winner === null ? null : view.winner === view.you ? view.rival : view.own;
  return (
    <svg
      ref={svgRef ?? null}
      class="cd-arena"
      viewBox={`0 0 ${ARENA_VIEW.width} ${ARENA_VIEW.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={text.arena}
      data-testid="arena"
    >
      <defs>
        <linearGradient id={`cd-sky-${view.you}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1b1747" />
          <stop offset="0.55" stop-color="#5a2b66" />
          <stop offset="1" stop-color="#e9785e" />
        </linearGradient>
      </defs>
      <rect x="-60" y="-60" width="220" height="130" fill={`url(#cd-sky-${view.you})`} />
      {STARS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} class="cd-star" />
      ))}
      <circle cx="78" cy="14" r="4.2" class="cd-moon" />
      <circle cx="80" cy="12.8" r="3.6" class="cd-moon__cut" />
      <path d={FAR_HILLS} class="cd-hills" />
      <path d={ground} class="cd-ground" data-testid="ground" />
      <path d={edge} class="cd-ground__edge" fill="none" />
      {view.craters.map((x) => (
        <ellipse
          key={x}
          cx={x}
          cy={surfaceY(ridge, x) + 0.3}
          rx="2.4"
          ry="0.9"
          class="cd-crater"
          data-testid="crater"
        />
      ))}
      <Cannon
        x={view.own.x}
        y={view.own.y}
        angle={ownAngle}
        tone={view.you}
        facing={1}
        testId="cannon-own"
      />
      <Cannon
        x={view.rival.x}
        y={view.rival.y}
        angle={rivalAngle}
        tone={rival}
        facing={-1}
        testId="cannon-rival"
      />
      {trail.length > 1 && (
        <polyline
          points={trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
          class="cd-trail"
          fill="none"
          data-testid="trail"
        />
      )}
      {view.shell && (
        <g transform={`translate(${view.shell.x} ${view.shell.y})`} data-testid="shell">
          <circle r="2" class="cd-shell__glow" />
          <circle r="1.15" class="cd-shell" />
        </g>
      )}
      {hitAt && <Burst x={hitAt.x} y={hitAt.y} still={reducedMotion} />}
    </svg>
  );
}
