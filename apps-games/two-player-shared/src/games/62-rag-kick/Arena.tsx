import type { Seat } from "@web-games/two-player-core";
import { FIELD_H, FIELD_W, WALL_H } from "@web-games/two-player-core/games/62-rag-kick";
import { GRASS, PAD_END, SEAT_COLOUR } from "./field";

/** Grass stripes along the field, 16 units each. */
const STRIPES = Array.from({ length: Math.ceil((FIELD_W + PAD_END * 2) / 16) }, (_, i) => i);

/** Three soft clouds in region pixels, as fractions of the width and height. */
const CLOUDS = [
  { x: 0.7, y: 0.18, w: 0.22 },
  { x: 0.82, y: 0.52, w: 0.16 },
  { x: 0.62, y: 0.82, w: 0.2 },
] as const;

/** A goal: a low striped wall with a ring marker, and a faint mouth above it that shows where a goal counts. */
function Goal({ x, side, colour }: { x: number; side: -1 | 1; colour: string }) {
  const left = side === -1 ? x - 4 : x;
  return (
    <g class="rag-goal" data-testid={`rag-goal-${side === -1 ? "own" : "rival"}`}>
      <rect
        class="rag-goal__mouth"
        x={left}
        y={WALL_H}
        width="4"
        height={FIELD_H - WALL_H}
        fill={colour}
      />
      {Array.from({ length: 6 }, (_, i) => (
        <rect
          key={i}
          class={i % 2 ? "rag-goal__stripe" : "rag-goal__stripe rag-goal__stripe--alt"}
          x={left}
          y={i * 3}
          width="4"
          height="3"
          fill={i % 2 ? colour : "#f4f1fa"}
        />
      ))}
      <circle class="rag-goal__ring" cx={left + 2} cy={WALL_H} r="2.2" stroke={colour} />
    </g>
  );
}

/**
 * The pitch in world units (x along the field, y up from the ground), with no text: striped grass
 * under the ground line, a light sky field above, a goal at each end.
 */
export function Arena({ seat, rival }: { seat: Seat; rival: Seat }) {
  return (
    <g class="rag-arena" data-testid={`rag-arena-${seat}`}>
      <rect class="rag-sky" x={-PAD_END} y="0" width={FIELD_W + PAD_END * 2} height={FIELD_H + 8} />
      <rect
        class="rag-ground"
        x={-PAD_END}
        y={-GRASS}
        width={FIELD_W + PAD_END * 2}
        height={GRASS}
      />
      {STRIPES.map((i) => (
        <rect
          key={i}
          class={i % 2 ? "rag-stripe" : "rag-stripe rag-stripe--alt"}
          x={-PAD_END + i * 16}
          y={-GRASS}
          width="16"
          height={GRASS}
        />
      ))}
      <line class="rag-groundline" x1={-PAD_END} y1="0" x2={FIELD_W + PAD_END} y2="0" />
      <line class="rag-endline" x1="0" y1="0" x2="0" y2={FIELD_H} />
      <line class="rag-endline" x1={FIELD_W} y1="0" x2={FIELD_W} y2={FIELD_H} />
      <line class="rag-halfway" x1={FIELD_W / 2} y1="0" x2={FIELD_W / 2} y2={FIELD_H} />
      <Goal x={0} side={-1} colour={SEAT_COLOUR[seat]} />
      <Goal x={FIELD_W} side={1} colour={SEAT_COLOUR[rival]} />
    </g>
  );
}

/** Clouds in region pixels (not in world units, so they stay round); they drift unless motion is reduced. */
export function Clouds({
  width,
  height,
  reduced,
}: {
  width: number;
  height: number;
  reduced: boolean;
}) {
  return (
    <g class="rag-clouds">
      {CLOUDS.map((c, i) => (
        <g
          key={i}
          class={reduced ? "rag-cloud" : "rag-cloud rag-cloud--drift"}
          style={{ animationDelay: `${i * -3}s` }}
        >
          <ellipse cx={c.x * width} cy={c.y * height} rx={c.w * width} ry={c.w * width * 0.28} />
          <ellipse
            cx={c.x * width - c.w * width * 0.4}
            cy={c.y * height + 3}
            rx={c.w * width * 0.55}
            ry={c.w * width * 0.2}
          />
        </g>
      ))}
    </g>
  );
}
