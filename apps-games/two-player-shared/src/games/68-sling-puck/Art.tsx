import type { Point, Seat } from "@web-games/two-player-core";
import {
  BAR_THICK,
  GAP_LEFT,
  GAP_RIGHT,
  HEIGHT,
  type HeldView,
  MID,
  PUCK_RADIUS,
  PULL_MAX,
  type PuckView,
  WIDTH,
} from "@web-games/two-player-core/games/68-sling-puck";

/** A pale glacier rink: faint checker, rounded inner rim, home lines with seat-coloured corners. */
export function Rink({ seat }: { seat: Seat }) {
  const rival = seat === "p1" ? "p2" : "p1";
  return (
    <g data-testid="rink">
      <rect x="-300" y="-300" width="700" height="800" class="sp-slate" />
      <rect x="-3" y="-3" width={WIDTH + 6} height={HEIGHT + 6} rx="9" class="sp-border" />
      <rect x="0" y="0" width={WIDTH} height={HEIGHT} rx="6" fill="url(#sp-ice)" class="sp-ice" />
      <rect x="2.5" y="2.5" width={WIDTH - 5} height={HEIGHT - 5} rx="4" class="sp-rim" />
      <line x1="6" y1="24" x2={WIDTH - 6} y2="24" class="sp-home" />
      <line x1="6" y1={HEIGHT - 24} x2={WIDTH - 6} y2={HEIGHT - 24} class="sp-home" />
      <Corners y={4} tone={rival} />
      <Corners y={HEIGHT - 4} tone={seat} flip />
      <circle cx={WIDTH / 2} cy={MID} r="9" class="sp-dot" />
      <Bar x={0} width={GAP_LEFT} />
      <Bar x={GAP_RIGHT} width={WIDTH - GAP_RIGHT} />
    </g>
  );
}

/** The paint for the ice pattern: a lighter checker. Defined once per svg. */
export function IceDefs() {
  return (
    <defs>
      <pattern id="sp-ice" width="10" height="10" patternUnits="userSpaceOnUse">
        <rect width="10" height="10" fill="#cfe9f5" />
        <rect width="5" height="5" fill="#dff2fa" />
        <rect x="5" y="5" width="5" height="5" fill="#dff2fa" />
      </pattern>
    </defs>
  );
}

function Corners({ y, tone, flip = false }: { y: number; tone: Seat; flip?: boolean }) {
  const s = flip ? -1 : 1;
  const left = `M7 ${y + s * 9} L7 ${y} L16 ${y}`;
  const right = `M${WIDTH - 7} ${y + s * 9} L${WIDTH - 7} ${y} L${WIDTH - 16} ${y}`;
  return (
    <g class={`sp-corner sp-corner--${tone}`}>
      <path d={left} />
      <path d={right} />
    </g>
  );
}

/** A golden pill-shaped barrier. */
function Bar({ x, width }: { x: number; width: number }) {
  return (
    <g data-testid="barrier">
      <rect
        x={x}
        y={MID - BAR_THICK / 2}
        width={width}
        height={BAR_THICK}
        rx={BAR_THICK / 2}
        class="sp-bar"
      />
      <rect
        x={x + 2}
        y={MID - 1.6}
        width={Math.max(0, width - 4)}
        height="1.2"
        rx="0.6"
        class="sp-bar__shine"
      />
    </g>
  );
}

/** A puck: seat-coloured rim and a lighter centre disc. Dimmed while its seat waits. */
export function Puck({
  puck,
  tone,
  lit,
  pulse,
  held,
}: {
  puck: PuckView;
  tone: Seat;
  lit: boolean;
  pulse: boolean;
  held: boolean;
}) {
  return (
    <g
      transform={`translate(${puck.x.toFixed(2)} ${puck.y.toFixed(2)})`}
      class={`sp-puck sp-puck--${tone}${lit ? " sp-puck--lit" : ""}${held ? " sp-puck--held" : ""}${puck.own ? "" : " sp-puck--rival"}`}
      data-testid={`puck-${puck.id}`}
      data-x={puck.x.toFixed(1)}
      data-y={puck.y.toFixed(1)}
      data-own={puck.own ? "true" : "false"}
      data-across={puck.across ? "true" : "false"}
    >
      {lit ? (
        <circle r={PUCK_RADIUS + 2.6} class={pulse ? "sp-glow sp-glow--pulse" : "sp-glow"} />
      ) : null}
      <circle r={PUCK_RADIUS} class="sp-puck__body" />
      <circle r={PUCK_RADIUS * 0.52} class="sp-puck__disc" />
      {puck.across ? <circle r={PUCK_RADIUS - 1.1} class="sp-puck__across" /> : null}
    </g>
  );
}

/** The slingshot band from the held puck to the pulled point, and the short aim line beyond it. */
export function Band({ held, puck }: { held: HeldView; puck: Point }) {
  const length = Math.hypot(held.dx, held.dy);
  const shown = length === 0 ? 0 : Math.min(length, PULL_MAX) / length;
  const end = { x: puck.x + held.dx * shown, y: puck.y + held.dy * shown };
  return (
    <g
      data-testid="band"
      data-armed={held.armed ? "true" : "false"}
      data-power={held.power.toFixed(2)}
    >
      {held.armed ? (
        <line
          x1={held.line[0].x}
          y1={held.line[0].y}
          x2={held.line[1].x}
          y2={held.line[1].y}
          class="sp-aim"
          data-testid="aim-line"
        />
      ) : null}
      <line
        x1={puck.x}
        y1={puck.y}
        x2={end.x}
        y2={end.y}
        class={held.armed ? "sp-band sp-band--armed" : "sp-band"}
      />
      <circle cx={end.x} cy={end.y} r="2.6" class="sp-knob" />
    </g>
  );
}

/** A small pill with a seat-coloured dot and two lines, drawn in the side margin. */
export function Badge({
  x,
  y,
  tone,
  label,
  value,
  note,
  id,
}: {
  x: number;
  y: number;
  tone: Seat;
  label: string;
  value: number;
  note: string;
  id: string;
}) {
  const long = label.length > 5;
  return (
    <g transform={`translate(${x} ${y})`} data-testid={id} data-value={value}>
      <rect x="-18" y="-12" width="36" height="28" rx="7" class="sp-badge" />
      <circle cx={long ? -14 : -8} cy="-6" r="2.4" class={`sp-badge__dot sp-badge__dot--${tone}`} />
      <text
        x={long ? -10 : -3}
        y="-4"
        textLength={long ? 26 : undefined}
        lengthAdjust="spacingAndGlyphs"
        class="sp-badge__label"
      >
        {label}
      </text>
      <text x="0" y="6" text-anchor="middle" class="sp-badge__value">
        {value}
      </text>
      <text x="0" y="13" text-anchor="middle" class="sp-badge__note">
        {note}
      </text>
    </g>
  );
}
