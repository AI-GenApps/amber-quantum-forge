import type { Point, Seat } from "@web-games/two-player-core";
import {
  BASE_INSET,
  BASE_LEFT,
  BASE_RIGHT,
  type HeldView,
  type PieceView,
  POCKET_RADIUS,
  POCKETS,
  PUCK_RADIUS,
  PULL_MAX,
  QUEEN_RADIUS,
  SIZE,
  STRIKER_RADIUS,
  type StrikerView,
} from "@web-games/two-player-core/games/86-carrom";
import { BASE_Y, baselineX, SLIDER } from "./geometry";
import { text } from "./messages";

/** The four corner pockets, the wood frame, the field with its baselines and the centre ring. */
export function Board({ seat }: { seat: Seat }) {
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  return (
    <g data-testid="board">
      <rect x="-300" y="-300" width="700" height="800" class="cr-floor" />
      <rect x="-5" y="-5" width="110" height="110" rx="9" class="cr-frame" />
      <rect x="-2.4" y="-2.4" width="104.8" height="104.8" rx="6.5" class="cr-frame__edge" />
      <rect x="0" y="0" width={SIZE} height={SIZE} rx="3" class="cr-field" />
      <rect x="6" y="6" width="88" height="88" rx="2" class="cr-field__inner" />
      <circle cx="50" cy="50" r="11" class="cr-ring" />
      <circle cx="50" cy="50" r="3.6" class="cr-ring cr-ring--small" />
      {POCKETS.map((pocket) => (
        <g key={`${pocket.x}-${pocket.y}`} data-testid="pocket">
          <path d={cornerArc(pocket)} class="cr-arc" />
          <circle cx={pocket.x} cy={pocket.y} r={POCKET_RADIUS + 1.1} class="cr-pocket__rim" />
          <circle cx={pocket.x} cy={pocket.y} r={POCKET_RADIUS} class="cr-pocket" />
        </g>
      ))}
      <Slot y={BASE_Y} tone={seat} />
      <Slot y={BASE_INSET} tone={rival} />
      <SideSlot x={BASE_INSET} />
      <SideSlot x={SIZE - BASE_INSET} />
    </g>
  );
}

/** A quarter arc that curves away from a corner pocket. */
const cornerArc = (pocket: Point): string => {
  const sx = pocket.x === 0 ? 1 : -1;
  const sy = pocket.y === 0 ? 1 : -1;
  const r = 17;
  return `M${pocket.x + sx * r} ${pocket.y} A${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${pocket.x} ${pocket.y + sy * r}`;
};

/** A baseline slot with a round cap at each end; the owner's cap carries the seat colour. */
function Slot({ y, tone }: { y: number; tone: Seat }) {
  return (
    <g data-testid={`baseline-${tone}`} class={`cr-slot cr-slot--${tone}`}>
      <line x1={BASE_LEFT} y1={y} x2={BASE_RIGHT} y2={y} class="cr-slot__line" />
      <circle cx={BASE_LEFT} cy={y} r="2.5" class="cr-slot__cap" />
      <circle cx={BASE_RIGHT} cy={y} r="2.5" class="cr-slot__cap" />
    </g>
  );
}

function SideSlot({ x }: { x: number }) {
  return (
    <g class="cr-slot cr-slot--side">
      <line x1={x} y1={BASE_LEFT} x2={x} y2={BASE_RIGHT} class="cr-slot__line" />
      <circle cx={x} cy={BASE_LEFT} r="2.5" class="cr-slot__cap" />
      <circle cx={x} cy={BASE_RIGHT} r="2.5" class="cr-slot__cap" />
    </g>
  );
}

/** A puck: a flat disc in the owner's colour with a ring groove; the queen is gold with a crown. */
export function Piece({ piece, tone }: { piece: PieceView; tone: Seat }) {
  const queen = piece.kind === "queen";
  return (
    <g
      transform={`translate(${piece.x.toFixed(2)} ${piece.y.toFixed(2)})`}
      class={queen ? "cr-piece cr-piece--queen" : `cr-piece cr-piece--${tone}`}
      data-testid={`piece-${piece.id}`}
      data-kind={piece.kind}
      data-own={piece.own ? "true" : "false"}
      data-x={piece.x.toFixed(1)}
      data-y={piece.y.toFixed(1)}
    >
      <circle r={queen ? QUEEN_RADIUS : PUCK_RADIUS} class="cr-piece__body" />
      <circle r={(queen ? QUEEN_RADIUS : PUCK_RADIUS) * 0.66} class="cr-piece__groove" />
      {queen ? (
        <path
          d="M-1.5 0.7 L-1.7 -1 L-0.6 -0.1 L0 -1.3 L0.6 -0.1 L1.7 -1 L1.5 0.7 Z"
          class="cr-crown"
        />
      ) : (
        <circle cx="-0.8" cy="-0.9" r="0.55" class="cr-piece__shine" />
      )}
    </g>
  );
}

/** The striker: ivory, with a four-petal mark in the seat colour. Dimmed while its seat waits. */
export function Striker({
  striker,
  tone,
  live,
  dim,
  pulse,
}: {
  striker: StrikerView;
  tone: Seat;
  live: boolean;
  dim: boolean;
  pulse: boolean;
}) {
  return (
    <g
      transform={`translate(${striker.x.toFixed(2)} ${striker.y.toFixed(2)})`}
      class={`cr-striker cr-striker--${tone}${dim ? " cr-striker--dim" : ""}`}
      data-testid="striker"
      data-x={striker.x.toFixed(1)}
      data-y={striker.y.toFixed(1)}
      data-live={live ? "true" : "false"}
    >
      {live ? (
        <circle r={STRIKER_RADIUS + 2.4} class={pulse ? "cr-glow cr-glow--pulse" : "cr-glow"} />
      ) : null}
      <circle r={STRIKER_RADIUS} class="cr-striker__body" />
      {[0, 90, 180, 270].map((turn) => (
        <ellipse
          key={turn}
          cx="0"
          cy="-1.45"
          rx="0.65"
          ry="1.05"
          transform={`rotate(${turn})`}
          class="cr-striker__petal"
        />
      ))}
      <circle r="0.5" class="cr-striker__heart" />
    </g>
  );
}

/** The slider bar under the board: a groove, tick marks and a thumb that follows the striker. */
export function Slider({
  x,
  tone,
  live,
  dim,
}: {
  x: number;
  tone: Seat;
  live: boolean;
  dim: boolean;
}) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(baselineX);
  return (
    <g
      class={`cr-slider${dim ? " cr-slider--dim" : ""}${live ? " cr-slider--live" : ""}`}
      data-testid="slider"
      data-x={x.toFixed(1)}
    >
      <rect
        x={SLIDER.left}
        y={SLIDER.y - 4}
        width={SLIDER.right - SLIDER.left}
        height="8"
        rx="4"
        class="cr-slider__bar"
      />
      <line x1={BASE_LEFT} y1={SLIDER.y} x2={BASE_RIGHT} y2={SLIDER.y} class="cr-slider__groove" />
      {ticks.map((t) => (
        <line key={t} x1={t} y1={SLIDER.y - 2} x2={t} y2={SLIDER.y + 2} class="cr-slider__tick" />
      ))}
      <circle cx={x} cy={SLIDER.y} r="3.6" class={`cr-slider__thumb cr-slider__thumb--${tone}`} />
    </g>
  );
}

/** The pull from the striker to the finger, a power meter along it and the aim line beyond. */
export function Band({ held, striker }: { held: HeldView; striker: Point }) {
  const length = Math.hypot(held.dx, held.dy);
  const shown = length === 0 ? 0 : Math.min(length, PULL_MAX) / length;
  const end = { x: striker.x + held.dx * shown, y: striker.y + held.dy * shown };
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
          class="cr-aim"
          data-testid="aim-line"
        />
      ) : null}
      <line
        x1={striker.x}
        y1={striker.y}
        x2={end.x}
        y2={end.y}
        class={held.armed ? "cr-band cr-band--armed" : "cr-band"}
      />
      <circle cx={end.x} cy={end.y} r="2.4" class="cr-knob" />
    </g>
  );
}

/** A small counter in a side column: a seat-coloured dot, a label and a number. */
export function Counter({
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
  return (
    <g transform={`translate(${x} ${y})`} data-testid={id} data-value={value}>
      <rect x="-11" y="-14" width="22" height="30" rx="5" class="cr-badge" />
      <circle cy="-10" r="1.8" class={`cr-badge__dot cr-badge__dot--${tone}`} />
      {/* A long name is squeezed to the badge's width. */}
      <text
        x="0"
        y="-2.4"
        text-anchor="middle"
        class="cr-badge__label"
        textLength={label.length > 6 ? 20 : undefined}
        lengthAdjust="spacingAndGlyphs"
      >
        {label}
      </text>
      <text x="0" y="6.4" text-anchor="middle" class="cr-badge__value">
        {value}
      </text>
      <text x="0" y="13.4" text-anchor="middle" class="cr-badge__note">
        {note}
      </text>
    </g>
  );
}

/** The queen's state: on the board, waiting to be covered, or covered by a seat. */
export function QueenBadge({
  x,
  y,
  status,
  tone,
}: {
  x: number;
  y: number;
  status: "board" | "pending" | "covered";
  tone: Seat | null;
}) {
  const note = text.queenNote[status];
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-testid="queen-badge"
      data-status={status}
      data-by={tone ?? ""}
    >
      <rect x="-11" y="-14" width="22" height="30" rx="5" class="cr-badge" />
      <circle cy="-6" r="4.4" class={`cr-queen-dot cr-queen-dot--${status}`} />
      <path d="M-2.4 -4.6 L-2.6 -7.4 L-1 -6 L0 -8 L1 -6 L2.6 -7.4 L2.4 -4.6 Z" class="cr-crown" />
      {status === "covered" && tone ? (
        <circle cy="-6" r="5.6" class={`cr-queen-ring cr-queen-ring--${tone}`} />
      ) : null}
      <text x="0" y="5" text-anchor="middle" class="cr-badge__label">
        {text.queenLabel}
      </text>
      <text x="0" y="12.6" text-anchor="middle" class="cr-badge__note">
        {note}
      </text>
    </g>
  );
}
