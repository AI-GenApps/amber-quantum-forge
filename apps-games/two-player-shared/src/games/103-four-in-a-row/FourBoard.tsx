import type { FourView } from "@web-games/two-player-core/games/103-four-in-a-row";
import type { Coord } from "@web-games/two-player-core/kits/grid";
import { cellAt } from "@web-games/two-player-core/kits/grid";
import { useMemo } from "preact/hooks";
import { sprite } from "../../themes/sprites";
import { cellCentre, type FourLayout, ghostCentre } from "./layout";
import { text } from "./messages";

const circlePath = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** The slate slab: one rounded plate with a round hole per cell (even-odd fill). */
const slabPath = (layout: FourLayout, columns: number, rows: number): string => {
  const x = layout.left - 8;
  const y = layout.boardTop - 8;
  const w = columns * layout.cell + 16;
  const h = rows * layout.cell + 16;
  const r = 16;
  let d = `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const c = cellCentre(layout, col, row);
      d += circlePath(c.x, c.y, layout.cell * 0.41);
    }
  }
  return d;
};

export interface FourBoardProps {
  view: FourView;
  layout: FourLayout;
  /** The seat this copy belongs to: the ghost wears its colour. */
  seat: "p1" | "p2";
  /** Column the ghost hovers over, or null. */
  ghost: number | null;
  /** Shows a down arrow over every open column: where a disc can be dropped. */
  arrows?: boolean;
  /** True when the dropped disc should fall and squash; false for reduced motion. */
  animate: boolean;
  testId: string;
}

/** A disc: coral with a dot for Red, blue with a ring for Blue, so shape differs as well as colour. */
function Disc({ seat, r }: { seat: "p1" | "p2"; r: number }) {
  const href = sprite("103-four-in-a-row", seat);
  if (href)
    return <image href={href} x={-r * 1.17} y={-r * 1.17} width={r * 2.34} height={r * 2.34} />;
  return (
    <>
      <circle class={`fiar-disc fiar-disc--${seat}`} r={r} />
      {seat === "p1" ? (
        <circle class="fiar-mark fiar-mark--dot" r={r * 0.3} />
      ) : (
        <circle class="fiar-mark fiar-mark--ring" r={r * 0.46} stroke-width={r * 0.18} />
      )}
    </>
  );
}

/** The whole board of one seat: backing, discs, the front slab with holes, win pulse and the ghost. */
export function FourBoard({
  view,
  layout,
  seat,
  ghost,
  arrows = false,
  animate,
  testId,
}: FourBoardProps) {
  const { board } = view;
  const slab = useMemo(() => slabPath(layout, board.width, board.height), [layout, board]);
  const r = layout.cell * 0.4;
  const win = new Set((view.line ?? []).map((at: Coord) => `${at.x},${at.y}`));
  const discs: Array<{ x: number; y: number; seat: "p1" | "p2" }> = [];
  for (let y = 0; y < board.height; y += 1) {
    for (let x = 0; x < board.width; x += 1) {
      const seat = cellAt(board, { x, y });
      if (seat) discs.push({ x, y, seat });
    }
  }
  const last = view.last;
  const ghostFull = ghost !== null && cellAt(board, { x: ghost, y: 0 }) !== null;
  return (
    <svg
      class="fiar-board"
      data-testid={testId}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={text.board}
    >
      <rect
        class="fiar-back"
        x={layout.left}
        y={layout.boardTop}
        width={board.width * layout.cell}
        height={board.height * layout.cell}
      />
      {ghost !== null && (
        <rect
          class="fiar-lane"
          x={layout.left + ghost * layout.cell}
          y={layout.ghostTop}
          width={layout.cell}
          height={layout.boardTop - layout.ghostTop + board.height * layout.cell}
          data-testid={`${testId}-lane`}
        />
      )}
      {discs.map(({ x, y, seat }) => {
        const c = cellCentre(layout, x, y);
        const falling = animate && last !== null && last.x === x && last.y === y;
        const winning = win.has(`${x},${y}`);
        return (
          <g
            key={`${x}-${y}`}
            transform={`translate(${c.x} ${c.y})`}
            data-testid={`${testId}-disc-${x}-${y}`}
            data-seat={seat}
            data-last={last?.x === x && last.y === y}
          >
            <g
              class={`${falling ? "fiar-fall" : ""}${winning ? " fiar-win" : ""}`}
              style={falling ? { "--drop": `${c.y - ghostCentre(layout, x).y}px` } : undefined}
            >
              <Disc seat={seat} r={r} />
            </g>
          </g>
        );
      })}
      <path class="fiar-slab" d={slab} fill-rule="evenodd" />
      {arrows &&
        Array.from({ length: board.width }, (_, x) =>
          cellAt(board, { x, y: 0 }) === null ? (
            <path
              key={x}
              class="fiar-arrow"
              transform={`translate(${ghostCentre(layout, x).x} ${ghostCentre(layout, x).y})`}
              d={`M${-r * 0.45} ${-r * 0.2}L0 ${r * 0.3}L${r * 0.45} ${-r * 0.2}`}
            />
          ) : null,
        )}
      {ghost !== null && (
        <g
          class={`fiar-ghost${ghostFull ? " fiar-ghost--blocked" : ""}`}
          transform={`translate(${ghostCentre(layout, ghost).x} ${ghostCentre(layout, ghost).y})`}
          data-testid={`${testId}-ghost`}
          data-column={ghost}
        >
          <Disc seat={seat} r={r * 0.82} />
        </g>
      )}
    </svg>
  );
}
