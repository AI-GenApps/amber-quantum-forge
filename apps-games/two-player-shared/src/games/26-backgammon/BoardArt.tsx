import type { Point, Seat } from "@web-games/two-player-core";
import type { BackgammonView, MoveSource } from "@web-games/two-player-core/games/26-backgammon";
import { ownAt } from "@web-games/two-player-core/games/26-backgammon";
import { barCentres, Checker, rowCentres, Stack } from "./Checkers";
import {
  type BgLayout,
  barBox,
  cellOfRel,
  centreOf,
  half,
  offBox,
  POINT_COUNT,
  pointBox,
  relOf,
  type Spot,
} from "./geometry";
import { text } from "./messages";

export interface BoardArtProps {
  layout: BgLayout;
  seat: Seat;
  view: BackgammonView;
  selected: MoveSource | null;
  /** Landings of the lifted checker with the die each uses. */
  targets: ReadonlyMap<Spot, number>;
  movable: readonly Spot[];
  /** Where the finger carries the lifted checker. */
  drag: Point | null;
}

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** The wedge of a point: base on the column's outer edge, tip toward the bar. */
const wedge = (box: { x: number; y: number; w: number; h: number }, left: boolean): string => {
  const base = left ? box.x : box.x + box.w;
  const tip = left ? box.x + box.w - 2 : box.x + 2;
  return `${base},${box.y + 1} ${base},${box.y + box.h - 1} ${tip},${box.y + box.h / 2}`;
};

/** A small die label where a landing is offered; a dot marks a landing that hits a lone checker. */
function Offer({
  x,
  y,
  die,
  hit,
  testId,
}: {
  x: number;
  y: number;
  die: number;
  hit: boolean;
  testId: string;
}) {
  return (
    <g class="bg-offer" data-testid={testId} data-die={die} data-hit={hit ? "true" : "false"}>
      <circle cx={x} cy={y} r={9} class="bg-offer__disc" />
      <text x={x} y={y + 4} text-anchor="middle" class="bg-offer__die">
        {die}
      </text>
      {hit ? <circle cx={x + 7} cy={y - 7} r={3.5} class="bg-offer__hit" /> : null}
    </g>
  );
}

/**
 * One seat's whole board, drawn upright from that seat's side: points as sideways wedges in two
 * columns, the bar between them, the off trays at the right edge. Own checkers sit at the bottom
 * half of the bar and the tray, the rival's at the top.
 */
export function BoardArt({ layout, seat, view, selected, targets, movable, drag }: BoardArtProps) {
  const rival = rivalOf(seat);
  const r = layout.radius;
  const bar = barBox(layout);
  const off = offBox(layout);
  const height = layout.boardTop + layout.boardH + 4;
  const carrying = drag !== null && selected !== null;
  const points = Array.from({ length: POINT_COUNT }, (_, i) => i);

  const checkersOn = (index: number): { owner: Seat; count: number } | null => {
    const own = ownAt(view, seat, index);
    if (own > 0) return { owner: seat, count: own };
    const other = ownAt(view, rival, index);
    return other > 0 ? { owner: rival, count: other } : null;
  };

  return (
    <svg
      class="bg-board"
      width={layout.width}
      height={height}
      viewBox={`0 0 ${layout.width} ${height}`}
      data-testid={`bg-board-${seat}`}
      role="img"
      aria-label={text.board}
    >
      <rect
        class="bg-slab"
        x={layout.boardLeft - 3}
        y={layout.boardTop - 3}
        width={layout.boardW + 6}
        height={layout.boardH + 6}
        rx={9}
      />
      <rect class="bg-bar" x={bar.x} y={bar.y} width={bar.w} height={bar.h} />
      <rect class="bg-off" x={off.x} y={off.y} width={off.w} height={off.h} />
      <line
        class="bg-mid"
        x1={bar.x}
        x2={bar.x + bar.w}
        y1={bar.y + bar.h / 2}
        y2={bar.y + bar.h / 2}
      />
      <line
        class="bg-mid"
        x1={off.x}
        x2={off.x + off.w}
        y1={off.y + off.h / 2}
        y2={off.y + off.h / 2}
      />
      {points.map((index) => {
        const box = pointBox(layout, seat, index);
        const rel = relOf(seat, index);
        const { side, row } = cellOfRel(rel);
        const left = side === "left";
        const open = movable.includes(index) && selected !== index;
        const lit = selected === index;
        const aimed = targets.has(index);
        return (
          <polygon
            key={index}
            points={wedge(box, left)}
            class={`bg-point bg-point--${rel % 2 === 0 ? "a" : "b"}${open ? " bg-point--open" : ""}${
              lit ? " bg-point--lit" : ""
            }${aimed ? " bg-point--aim" : ""}`}
            data-testid={`bg-point-${seat}-${index}`}
            data-side={side}
            data-row={row}
          />
        );
      })}
      {points.map((index) => {
        const here = checkersOn(index);
        if (!here) return null;
        const box = pointBox(layout, seat, index);
        const { side } = cellOfRel(relOf(seat, index));
        const lifted = selected === index && here.owner === seat;
        return (
          <Stack
            key={index}
            owner={here.owner}
            centres={rowCentres(box, side, here.count, r)}
            r={r}
            liftTop={lifted && !carrying}
            hideTop={lifted && carrying}
            testId={`bg-stack-${seat}-${index}`}
          />
        );
      })}
      {([seat, rival] as const).map((owner) => {
        const count = view.bar[owner];
        if (count === 0) return null;
        const own = owner === seat;
        const lifted = own && selected === "bar";
        return (
          <Stack
            key={owner}
            owner={owner}
            centres={barCentres(half(bar, own), own, count, r)}
            r={r}
            liftTop={lifted && !carrying}
            hideTop={lifted && carrying}
            testId={`bg-bar-${seat}-${owner}`}
          />
        );
      })}
      {([seat, rival] as const).map((owner) => {
        const count = view.off[owner];
        const own = owner === seat;
        const box = half(off, own);
        return (
          <g
            key={owner}
            class={`bg-tray bg-tray--${owner}`}
            data-testid={`bg-off-${seat}-${owner}`}
            data-count={count}
          >
            {Array.from({ length: count }, (_, i) => (
              <rect
                key={i}
                class="bg-tray__chip"
                x={box.x + 3}
                width={box.w - 6}
                height={4}
                rx={2}
                y={own ? box.y + box.h - 6 - i * 5 : box.y + 2 + i * 5}
              />
            ))}
            <text
              class="bg-tray__count"
              x={box.x + box.w / 2}
              y={own ? box.y + 12 : box.y + box.h - 5}
              text-anchor="middle"
            >
              {count}
            </text>
          </g>
        );
      })}
      {[...targets].map(([spot, die]) => {
        if (spot === "bar") return null;
        const box = spot === "off" ? half(off, true) : pointBox(layout, seat, spot);
        const c = centreOf(box);
        const left = spot !== "off" && cellOfRel(relOf(seat, spot)).side === "left";
        const x = spot === "off" ? c.x : left ? box.x + box.w - 22 : box.x + 22;
        const hit = spot !== "off" && ownAt(view, rival, spot) === 1;
        return (
          <Offer
            key={String(spot)}
            x={x}
            y={c.y}
            die={die}
            hit={hit}
            testId={`bg-offer-${seat}-${spot}`}
          />
        );
      })}
      {carrying && drag ? (
        <g data-testid={`bg-ghost-${seat}`}>
          <Checker owner={seat} x={drag.x} y={drag.y - 18} r={r + 2} lifted />
        </g>
      ) : null}
    </svg>
  );
}
