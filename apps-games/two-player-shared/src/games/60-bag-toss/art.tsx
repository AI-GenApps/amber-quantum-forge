import {
  BAG_RADIUS,
  BOARD_HALF_LENGTH,
  BOARD_HALF_WIDTH,
  HOLE_RADIUS,
} from "@web-games/two-player-core/games/60-bag-toss";
import { type BoardLayout, CIRCLE, toPixels } from "./geometry";

/** The slanted plank board in soft teal with butter rails, a dark hole and a foul bar. */
export function BoardArt({ layout }: { layout: BoardLayout }) {
  const { scale } = layout;
  const a = toPixels(layout, -BOARD_HALF_WIDTH, -BOARD_HALF_LENGTH);
  const w = BOARD_HALF_WIDTH * 2 * scale;
  const h = BOARD_HALF_LENGTH * 2 * scale;
  const hole = toPixels(layout, 0, 0);
  const foul = toPixels(layout, 0, CIRCLE.y - 13);
  const circle = toPixels(layout, CIRCLE.x, CIRCLE.y);
  const seams = [-0.5, 0, 0.5];
  return (
    <g data-testid="bag-board">
      <rect class="bt-rail" x={a.x - 5} y={a.y - 5} width={w + 10} height={h + 10} rx={8} />
      <rect class="bt-plank" x={a.x} y={a.y} width={w} height={h} rx={5} />
      {seams.map((share) => (
        <line
          key={share}
          class="bt-seam"
          x1={a.x + w / 2 + share * w}
          y1={a.y + 4}
          x2={a.x + w / 2 + share * w}
          y2={a.y + h - 4}
        />
      ))}
      <circle class="bt-hole-rim" cx={hole.x} cy={hole.y} r={(HOLE_RADIUS + 1.2) * scale} />
      <circle class="bt-hole" cx={hole.x} cy={hole.y} r={HOLE_RADIUS * scale} />
      <line
        class="bt-foul"
        x1={layout.cx - 30 * scale}
        y1={foul.y}
        x2={layout.cx + 30 * scale}
        y2={foul.y}
      />
      <circle class="bt-circle" cx={circle.x} cy={circle.y} r={CIRCLE.r * scale} />
    </g>
  );
}

/** A cloth bag: a square with a stitched border in the owner's colour. */
export function BagArt({
  cx,
  cy,
  scale,
  own,
  lift = 0,
  shrink = 1,
  fade = 1,
  turn = 0,
  testid,
  hole = false,
}: {
  cx: number;
  cy: number;
  scale: number;
  own: boolean;
  lift?: number;
  shrink?: number;
  fade?: number;
  turn?: number;
  testid: string;
  hole?: boolean;
}) {
  const half = BAG_RADIUS * scale * shrink * (1 + lift * 0.45);
  return (
    <g
      data-testid={testid}
      data-hole={hole ? "true" : "false"}
      data-owner={own ? "own" : "rival"}
      opacity={fade}
      transform={`translate(${cx.toFixed(1)} ${(cy - lift * 22).toFixed(1)}) rotate(${turn})`}
    >
      {lift > 0 ? (
        <rect
          class="bt-shadow"
          x={-half}
          y={-half + lift * 22}
          width={half * 2}
          height={half * 2}
          rx={half * 0.3}
        />
      ) : null}
      <rect
        class={own ? "bt-bag bt-bag--own" : "bt-bag bt-bag--rival"}
        x={-half}
        y={-half}
        width={half * 2}
        height={half * 2}
        rx={half * 0.3}
      />
      <rect
        class="bt-stitch"
        x={-half * 0.72}
        y={-half * 0.72}
        width={half * 1.44}
        height={half * 1.44}
        rx={half * 0.18}
      />
    </g>
  );
}

/** A little ring of puffs where a bag drops in the hole. */
export function Puff({ cx, cy, age }: { cx: number; cy: number; age: number }) {
  const grow = Math.min(1, age / 16);
  const puffs = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2);
  return (
    <g data-testid="bag-puff" opacity={1 - grow * 0.85}>
      {puffs.map((angle) => (
        <circle
          key={angle}
          class="bt-puff"
          cx={cx + Math.cos(angle) * (6 + grow * 16)}
          cy={cy + Math.sin(angle) * (6 + grow * 16)}
          r={3.5 - grow * 1.5}
        />
      ))}
    </g>
  );
}

/** A row of little bags: how many a seat has left to throw. */
export function BagStack({
  left,
  total,
  own,
  x,
  y,
  testid,
}: {
  left: number;
  total: number;
  own: boolean;
  x: number;
  y: number;
  testid: string;
}) {
  return (
    <g data-testid={testid} data-count={left} transform={`translate(${x} ${y})`}>
      {Array.from({ length: total }, (_, i) => (
        <rect
          // The bags of a stack are fixed places, so the slot number is their identity.
          key={i}
          class={`${own ? "bt-bag bt-bag--own" : "bt-bag bt-bag--rival"}${i < left ? "" : " bt-bag--gone"}`}
          x={i * 17}
          y={0}
          width={14}
          height={14}
          rx={4}
        />
      ))}
    </g>
  );
}
