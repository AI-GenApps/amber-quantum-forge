import type { Point, Seat } from "@web-games/two-player-core";
import {
  CANE_W,
  FIELD_H,
  FIELD_W,
  STAR_RADIUS,
} from "@web-games/two-player-core/games/44-bamboo-slice";
import { caneLeft, caneMiddle, type RowKind, rowY } from "./geometry";

const HALF = 8;

/** Warm earth floor with faint round stamp marks; it bleeds past the picture so no seat shows bare edges. */
export function Floor() {
  return (
    <g data-testid="floor">
      <rect x="-200" y="-200" width="500" height="560" class="bs-earth" />
      <rect x="0" y="0" width={FIELD_W} height={FIELD_H} rx="4" class="bs-field" />
      <g class="bs-stamps">
        <circle cx="26" cy="64" r="9" />
        <circle cx="74" cy="92" r="11" />
        <circle cx="50" cy="132" r="7" />
        <circle cx="18" cy="108" r="5" />
        <circle cx="84" cy="40" r="6" />
      </g>
      <line x1="2" y1={FIELD_H / 2} x2={FIELD_W - 2} y2={FIELD_H / 2} class="bs-midline" />
    </g>
  );
}

/** A standing cane: a pale green stem, two nodes and a cap in the seat's colour. */
export function Cane({ index, row, seat }: { index: number; row: RowKind; seat: Seat }) {
  const left = caneLeft(index);
  const top = rowY(row) - HALF;
  return (
    <g class={`bs-cane bs-cane--${seat}`} data-testid={`cane-${row}-${index}`} data-standing="true">
      <rect
        x={left}
        y={top}
        width={CANE_W}
        height={HALF * 2}
        rx={CANE_W / 2}
        class="bs-cane__stem"
      />
      <rect x={left} y={top + 5} width={CANE_W} height="1.8" class="bs-cane__node" />
      <rect x={left} y={top + 9.2} width={CANE_W} height="1.8" class="bs-cane__node" />
      <rect
        x={left + 1.4}
        y={top + 1.2}
        width="1.6"
        height={HALF * 2 - 2.4}
        rx="0.8"
        class="bs-cane__shine"
      />
      <circle
        cx={caneMiddle(index)}
        cy={row === "own" ? top + 2.4 : top + HALF * 2 - 2.4}
        r="2.4"
        class="bs-cane__cap"
      />
    </g>
  );
}

/** What is left of a cut cane: a flat stump on the row line. */
export function Stump({ index, row, seat }: { index: number; row: RowKind; seat: Seat }) {
  return (
    <g
      data-testid={`cane-${row}-${index}`}
      data-standing="false"
      class={`bs-stump bs-cane--${seat}`}
    >
      <rect
        x={caneLeft(index)}
        y={rowY(row) - 2}
        width={CANE_W}
        height="4"
        rx="1.6"
        class="bs-cane__stem"
      />
      <rect
        x={caneLeft(index)}
        y={rowY(row) - 0.4}
        width={CANE_W}
        height="1.2"
        class="bs-cane__node"
      />
    </g>
  );
}

/** The cut-off top of a cane, tumbling toward the middle of the field. */
export function Falling({
  index,
  row,
  seat,
  still,
}: {
  index: number;
  row: RowKind;
  seat: Seat;
  still: boolean;
}) {
  const sign = row === "own" ? -1 : 1;
  const left = caneLeft(index);
  const y = rowY(row);
  return (
    <g
      class={`bs-cane bs-cane--${seat} bs-fall${still ? " bs-fall--still" : ""}`}
      style={{ "--bs-dir": String(sign), "--bs-lean": String(index % 2 === 0 ? 1 : -1) }}
      data-testid={`falling-${row}-${index}`}
    >
      <rect
        x={left}
        y={row === "own" ? y - HALF : y + 2}
        width={CANE_W}
        height="6"
        rx="2.4"
        class="bs-cane__stem"
      />
      <rect
        x={left}
        y={row === "own" ? y - HALF + 2.4 : y + 4}
        width={CANE_W}
        height="1.4"
        class="bs-cane__node"
      />
    </g>
  );
}

/** A four-point throwing star with a hollow centre, in slate. */
export function Star({
  at,
  angle,
  idle,
  live,
}: {
  at: Point;
  angle: number;
  idle: boolean;
  live: boolean;
}) {
  const r = STAR_RADIUS + 1.5;
  const k = 2.1;
  const d = `M0 ${-r} L${k} ${-k} L${r} 0 L${k} ${k} L0 ${r} L${-k} ${k} L${-r} 0 L${-k} ${-k} Z M1.7 0 A1.7 1.7 0 1 0 -1.7 0 A1.7 1.7 0 1 0 1.7 0 Z`;
  return (
    <g
      transform={`translate(${at.x.toFixed(2)} ${at.y.toFixed(2)})`}
      data-testid="star"
      data-x={at.x.toFixed(1)}
      data-y={at.y.toFixed(1)}
    >
      {live ? <circle r="13" class="bs-grab" /> : null}
      <circle r="9.5" class="bs-rest" />
      <g transform={`rotate(${angle.toFixed(1)})`}>
        <path d={d} fill-rule="evenodd" class={idle ? "bs-star bs-star--idle" : "bs-star"} />
      </g>
    </g>
  );
}

/** The thin ghost of the finger's swipe; feedback only, it never shows where the star lands. */
export function Ghost({ trail }: { trail: readonly Point[] }) {
  if (trail.length < 2) return null;
  const points = trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return <polyline points={points} class="bs-ghost" data-testid="ghost" />;
}

/** Where the star flew on the last throw, drawn faintly for the beat after it lands. */
export function Flown({ path }: { path: readonly Point[] }) {
  if (path.length < 2) return null;
  const points = path.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return <polyline points={points} class="bs-flown" data-testid="flown" />;
}
