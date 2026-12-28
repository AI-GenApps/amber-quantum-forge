import { PULL_MAX } from "./limits";
import type { GizmoProps } from "./skin";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;

/**
 * The pull ring around the seat's ball: the seat to move has it live (a dashed ring one full pull
 * wide, filling with power and turning butter-yellow at full power, plus a band to the finger),
 * the waiting seat's ring is greyed.
 */
export function PullGizmo({ view, seat, ball, perPixel, live, reduced }: GizmoProps) {
  if (view.balls[seat].holed) return null;
  const radius = PULL_MAX * perPixel;
  const circumference = 2 * Math.PI * radius;
  const power = live ? (view.shot?.power ?? 0) : 0;
  const pull = live ? view.pull : null;
  const handle = pull
    ? {
        x: ball.x + pull.dx * perPixel,
        y: ball.y + pull.dy * perPixel,
      }
    : null;
  const full = power >= 0.98;
  return (
    <g
      class={`pt-gizmo ${live ? "pt-gizmo--live" : "pt-gizmo--idle"}`}
      data-testid="pull-ring"
      data-live={live ? "true" : "false"}
      data-power={power.toFixed(2)}
      data-full={full ? "true" : "false"}
    >
      <circle cx={ball.x} cy={ball.y} r={radius} class="pt-ring" />
      {live && power > 0 ? (
        <circle
          cx={ball.x}
          cy={ball.y}
          r={radius}
          class={full ? "pt-ring__fill pt-ring__fill--full" : "pt-ring__fill"}
          stroke={full ? undefined : SEAT_VAR[seat]}
          stroke-dasharray={`${power * circumference} ${circumference}`}
          transform={`rotate(-90 ${ball.x} ${ball.y})`}
        />
      ) : null}
      {live && !pull ? (
        <circle
          cx={ball.x}
          cy={ball.y}
          r="13"
          class={reduced ? "pt-grab" : "pt-grab pt-grab--pulse"}
          stroke={SEAT_VAR[seat]}
          data-testid="grab"
        />
      ) : null}
      {handle ? (
        <g data-testid="pull-handle">
          <line x1={ball.x} y1={ball.y} x2={handle.x} y2={handle.y} class="pt-band" />
          <circle cx={handle.x} cy={handle.y} r="7" class="pt-handle" stroke={SEAT_VAR[seat]} />
        </g>
      ) : null}
    </g>
  );
}
