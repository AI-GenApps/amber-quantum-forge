import { groundAt, type SideCourse } from "@web-games/two-player-core/games/8-putt-shot";
import { FINGER_RADIUS } from "../8-putt-shot/limits";
import type { GizmoProps } from "../8-putt-shot/skin";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;
/** The power arrow is this many segments; each lights as the charge passes its share. */
export const ARROW_SEGMENTS = 8;
const FIRST = 16;
const LENGTH = 9;
const GAP = 3;

/** The kicker, drawn small beside the ball: a rounded head, a plain shirt in the seat colour. */
function Kicker({ x, y, seat, pose }: { x: number; y: number; seat: "p1" | "p2"; pose: string }) {
  const swing = pose === "windup" ? [-8, -2] : pose === "kicked" ? [11, -6] : [5, 0];
  return (
    <g transform={`translate(${x} ${y})`} data-testid="kicker" data-pose={pose} class="kg-kicker">
      <line x1="0" y1="-7" x2="-3" y2="0" class="kg-leg" />
      <line x1="1" y1="-7" x2={swing[0]} y2={swing[1]} class="kg-leg" />
      <circle cx={swing[0]} cy={swing[1]} r="2.2" class="kg-shoe" />
      <rect x="-4.5" y="-18" width="9" height="12" rx="4" fill={SEAT_VAR[seat]} class="kg-shirt" />
      <line x1="-4" y1="-15" x2="-8" y2="-10" class="kg-arm" />
      <line
        x1="4"
        y1="-15"
        x2={pose === "kicked" ? 9 : 8}
        y2={pose === "kicked" ? -19 : -10}
        class="kg-arm"
      />
      <circle cx="0" cy="-22.5" r="4.4" class="kg-head" />
      <path d="M -4.2 -23.6 q 4.2 -4.2 8.4 0" class="kg-band" />
    </g>
  );
}

/**
 * The kick gizmo at the seat's ball: a guide ring where the finger should go, a segmented power
 * arrow along the angle that lights up as the charge climbs, and the kicker who swings with it.
 */
export function KickGizmo({ view, seat, ball, perPixel, live, place }: GizmoProps) {
  if (view.balls[seat].holed) return null;
  const course = view.course as SideCourse;
  const angle = view.shot?.angle ?? Math.PI / 4;
  const charge = live ? (view.charge ?? 0) : 0;
  const direction = { x: Math.cos(angle), y: -Math.sin(angle) };
  const pressed = live && view.holding;
  const finger =
    live && view.pull
      ? { x: ball.x + view.pull.dx * perPixel, y: ball.y + view.pull.dy * perPixel }
      : null;
  const followed = view.turn === seat && (view.stage === "flight" || view.stage === "beat");
  const pose = pressed ? "windup" : followed ? "kicked" : "rest";
  const foot = place.at(view.balls[seat].x, groundAt(course, view.balls[seat].x));
  return (
    <g
      class={`kg-gizmo ${live ? "kg-gizmo--live" : "kg-gizmo--idle"}`}
      data-testid="kick-gizmo"
      data-live={live ? "true" : "false"}
      data-charge={charge.toFixed(2)}
      data-angle={angle.toFixed(2)}
    >
      <Kicker x={foot.x - 18} y={foot.y} seat={seat} pose={pose} />
      <circle
        cx={ball.x}
        cy={ball.y}
        r={FINGER_RADIUS * perPixel}
        class="kg-guide"
        data-testid="guide-ring"
      />
      {live
        ? Array.from({ length: ARROW_SEGMENTS }, (_, i) => {
            const from = FIRST + i * (LENGTH + GAP);
            const lit = charge > i / ARROW_SEGMENTS;
            return (
              <line
                key={i}
                x1={ball.x + direction.x * from}
                y1={ball.y + direction.y * from}
                x2={ball.x + direction.x * (from + LENGTH)}
                y2={ball.y + direction.y * (from + LENGTH)}
                class={lit ? "kg-seg kg-seg--lit" : "kg-seg"}
                style={lit ? { stroke: SEAT_VAR[seat] } : undefined}
                data-testid={`seg-${i}`}
                data-lit={lit ? "true" : "false"}
                opacity={view.shot === null && !pressed ? 0.45 : 1}
              />
            );
          })
        : null}
      {finger ? (
        <circle
          cx={finger.x}
          cy={finger.y}
          r="7"
          class="kg-finger"
          stroke={SEAT_VAR[seat]}
          data-testid="finger"
        />
      ) : null}
    </g>
  );
}
