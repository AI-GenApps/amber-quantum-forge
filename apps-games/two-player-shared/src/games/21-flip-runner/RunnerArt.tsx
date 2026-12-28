import type { Seat } from "@web-games/two-player-core";
import type { ViewZone, Wall } from "@web-games/two-player-core/games/21-flip-runner";
import {
  type CorridorFrame,
  flightProgress,
  PUFF_TICKS,
  RIVET_GAP,
  RUN_Y,
  RUNNER_W,
  VIEW_H,
  WALL_W,
  yOf,
} from "./corridor";

const SPIKE_BASE = 18;
const SPIKE_TIP = 15;

/** The back wall, dusk teal with faint star dots that drift slowly (still when motion is reduced), and the two slate walls with rivets. */
export function Corridor({
  seat,
  frame,
  distance,
  still,
}: {
  seat: Seat;
  frame: CorridorFrame;
  distance: number;
  still: boolean;
}) {
  const [left, right] = frame.inner;
  const roll = distance % RIVET_GAP;
  const rivets = Array.from(
    { length: Math.ceil(VIEW_H / RIVET_GAP) + 2 },
    (_, k) => roll + (k - 1) * RIVET_GAP,
  );
  const drift = still ? 0 : distance * 0.25;
  return (
    <g data-testid={`flip-corridor-${seat}`}>
      <defs>
        <linearGradient id={`fr-back-${seat}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#17323f" />
          <stop offset="1" stop-color="#1f4c55" />
        </linearGradient>
        <linearGradient id={`fr-haze-${seat}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#14162b" stop-opacity="0.95" />
          <stop offset="1" stop-color="#14162b" stop-opacity="0" />
        </linearGradient>
        <linearGradient id={`fr-foot-${seat}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#14162b" stop-opacity="0" />
          <stop offset="1" stop-color="#14162b" stop-opacity="0.96" />
        </linearGradient>
      </defs>
      <rect width={frame.width} height={VIEW_H} fill="#14162b" />
      <rect x={left} y="0" width={right - left} height={VIEW_H} fill={`url(#fr-back-${seat})`} />
      <g class="fr-stars">
        {Array.from({ length: 16 }, (_, i) => {
          const x = left + 14 + ((i * 53) % (right - left - 28));
          const y = (((i * 61 + drift) % VIEW_H) + VIEW_H) % VIEW_H;
          return <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.1} />;
        })}
      </g>
      {[
        { x: left - WALL_W, side: 0 },
        { x: right, side: 1 },
      ].map(({ x, side }) => (
        <g key={side}>
          <rect class="fr-wall" x={x} y="0" width={WALL_W} height={VIEW_H} />
          <rect
            class="fr-wall-edge"
            x={side === 0 ? left - 3 : right}
            y="0"
            width="3"
            height={VIEW_H}
          />
          {rivets.map((y) => (
            <circle key={y} class="fr-rivet" cx={x + WALL_W / 2} cy={y} r="3" />
          ))}
        </g>
      ))}
    </g>
  );
}

/** One unsafe stretch of a wall: a notched drop into a plum void (gap), or a strip of coral spikes. */
export function ZoneArt({
  seat,
  zone,
  frame,
  distance,
}: {
  seat: Seat;
  zone: ViewZone;
  frame: CorridorFrame;
  distance: number;
}) {
  const [left, right] = frame.inner;
  const top = yOf(zone.end, distance);
  const bottom = yOf(zone.start, distance);
  const height = bottom - top;
  const x = zone.wall === 0 ? left - WALL_W : right;
  const edge = zone.wall === 0 ? left : right;
  const dir = zone.wall === 0 ? 1 : -1;
  const common = {
    "data-testid": `flip-zone-${seat}-${zone.id}`,
    "data-wall": zone.wall,
    "data-kind": zone.kind,
    "data-ahead": zone.ahead.toFixed(0),
  };
  if (zone.kind === "gap") {
    return (
      <g class="fr-gap" {...common}>
        <rect class="fr-void" x={x} y={top} width={WALL_W} height={height} />
        <path
          class="fr-void-shade"
          d={`M${edge},${top} l${dir * 16},6 l0,${height - 12} l${-dir * 16},6 Z`}
        />
        <path class="fr-notch" d={`M${x},${top} h${WALL_W} M${x},${bottom} h${WALL_W}`} />
        <path class="fr-notch fr-notch--inner" d={`M${edge},${top + 3} v${height - 6}`} />
      </g>
    );
  }
  const count = Math.max(1, Math.floor(height / SPIKE_BASE));
  const pitch = height / count;
  return (
    <g class="fr-spike" {...common}>
      {Array.from({ length: count }, (_, i) => {
        const y0 = top + i * pitch;
        return (
          <path
            key={y0}
            d={`M${edge},${y0 + 1} L${edge + dir * SPIKE_TIP},${y0 + pitch / 2} L${edge},${y0 + pitch - 1} Z`}
          />
        );
      })}
    </g>
  );
}

/** The soft haze over the far end of the corridor and the dark foot below the runner, where zones come in and drop out. */
export function Haze({ seat, frame }: { seat: Seat; frame: CorridorFrame }) {
  return (
    <g pointer-events="none">
      <rect width={frame.width} height="78" fill={`url(#fr-haze-${seat})`} />
      <rect y={RUN_Y} width={frame.width} height={VIEW_H - RUN_Y} fill={`url(#fr-foot-${seat})`} />
    </g>
  );
}

export interface RunnerProps {
  seat: Seat;
  frame: CorridorFrame;
  wall: Wall;
  air: number;
  cool: number;
  alive: boolean;
  tick: number;
  x: number;
  still: boolean;
}

/** A capsule-shaped runner with a visor in the seat colour and a short pennant that trails while it runs. */
export function Runner({ seat, frame, wall, air, cool, alive, tick, x, still }: RunnerProps) {
  const progress = flightProgress(air);
  const flying = air > 0;
  const lean = flying ? (wall === 1 ? 1 : -1) * Math.sin(progress * Math.PI) * 24 : 0;
  const sway = still || !alive ? 0 : Math.sin(tick * 0.5) * 5;
  const from = frame.inner[wall === 0 ? 1 : 0];
  return (
    <g
      data-testid={`flip-runner-${seat}`}
      data-wall={wall}
      data-air={air}
      data-alive={alive ? "true" : "false"}
      data-x={x.toFixed(1)}
    >
      {flying
        ? [0.22, 0.45, 0.7].map((back) => {
            const p = Math.max(0, progress - back * 0.5);
            const gx = from + (x - from) * (p / Math.max(progress, 0.001));
            return (
              <rect
                key={back}
                class="fr-trail"
                x={gx - RUNNER_W / 2}
                y={RUN_Y - 40}
                width={RUNNER_W}
                height="40"
                rx="10"
                style={{ opacity: 0.42 - back * 0.4 }}
              />
            );
          })
        : null}
      {!flying && cool > 0 && alive ? (
        <g class="fr-puff" data-testid={`flip-puff-${seat}`}>
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={x + (wall === 0 ? -3 : 3) * i}
              cy={RUN_Y - 6 - i * 7}
              r={3 + (PUFF_TICKS - cool) * 1.2}
              style={{ opacity: cool / PUFF_TICKS }}
            />
          ))}
        </g>
      ) : null}
      <g
        class={alive ? "fr-runner" : "fr-runner fr-runner--out"}
        transform={`translate(${x} ${RUN_Y}) rotate(${alive ? lean : wall === 0 ? -80 : 80} 0 -20)`}
      >
        <path class="fr-pennant" d={`M0,-2 Q${sway},12 ${sway * 1.6},24 Q${sway - 6},12 0,-2 Z`} />
        <rect class="fr-body" x={-RUNNER_W / 2} y="-40" width={RUNNER_W} height="40" rx="10" />
        <rect class="fr-visor" x={-6.5} y="-35" width="13" height="8" rx="4" />
        <rect class="fr-belt" x={-RUNNER_W / 2} y="-14" width={RUNNER_W} height="4" />
        {alive ? null : <path class="fr-cross" d="M-4,-34 L4,-28 M4,-34 L-4,-28" />}
      </g>
    </g>
  );
}
