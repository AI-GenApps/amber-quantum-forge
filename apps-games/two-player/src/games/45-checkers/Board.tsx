import type { CheckersView } from "@web-games/two-player-core/games/45-checkers";
import { Checker } from "./Checker";
import { type CheckersLayout, columnOf, rowOf, SIZE, SQUARES, squareCentre } from "./geometry";

export interface BoardProps {
  view: CheckersView;
  layout: CheckersLayout;
  /** The piece that is lit (selected, or mid-chain). */
  active: number | null;
  /** Squares the active piece may land on. */
  targets: readonly number[];
  /** Squares whose piece may move now (the seat's turn only). */
  movable: ReadonlySet<number>;
  /** The target under the finger while dragging. */
  hover: number | null;
  animate: boolean;
  testId: string;
}

const seatOf = (piece: number): "p1" | "p2" => (piece <= 2 ? "p1" : "p2");

/** The whole board of one seat: frame, squares, trail of the last hop, pieces, selection and dots. */
export function Board({
  view,
  layout,
  active,
  targets,
  movable,
  hover,
  animate,
  testId,
}: BoardProps) {
  const { cell } = layout;
  const r = cell * 0.4;
  const size = SIZE * cell;
  const last = view.last;
  const trail = last ? [last.from, last.to] : [];
  const slide = (square: number) => {
    if (!animate || !last || last.to !== square) return undefined;
    const from = squareCentre(layout, last.from);
    const to = squareCentre(layout, last.to);
    return { "--dx": `${from.x - to.x}px`, "--dy": `${from.y - to.y}px` };
  };
  const squares = Array.from({ length: SQUARES }, (_, square) => square);
  const mover = last && last.captured >= 0 ? seatOf(view.squares[last.to] ?? 1) : null;
  const ghost = last && mover && animate ? squareCentre(layout, last.captured) : null;
  return (
    <svg
      class="ck-board"
      data-testid={testId}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label="Checkers board"
    >
      <rect
        class="ck-frame"
        x={layout.left - 7}
        y={layout.boardTop - 7}
        width={size + 14}
        height={size + 14}
        rx={12}
      />
      <rect class="ck-light" x={layout.left} y={layout.boardTop} width={size} height={size} />
      {squares.map((square) => (
        <rect
          key={square}
          class="ck-dark"
          x={layout.left + columnOf(square) * cell}
          y={layout.boardTop + rowOf(square) * cell}
          width={cell}
          height={cell}
        />
      ))}
      {trail.map((square) => (
        <rect
          key={`trail-${square}`}
          class="ck-trail"
          x={layout.left + columnOf(square) * cell}
          y={layout.boardTop + rowOf(square) * cell}
          width={cell}
          height={cell}
        />
      ))}
      {active !== null && (
        <rect
          class="ck-select"
          data-testid={`${testId}-select`}
          data-square={active}
          x={layout.left + columnOf(active) * cell + 2}
          y={layout.boardTop + rowOf(active) * cell + 2}
          width={cell - 4}
          height={cell - 4}
          rx={6}
        />
      )}
      {ghost && last && mover && (
        <g class="ck-gone" transform={`translate(${ghost.x} ${ghost.y})`}>
          <Checker seat={mover === "p1" ? "p2" : "p1"} king={false} r={r} />
        </g>
      )}
      {squares.map((square) => {
        const piece = view.squares[square] ?? 0;
        if (piece === 0) return null;
        const c = squareCentre(layout, square);
        const seat = seatOf(piece);
        const lit = movable.has(square) && square !== active;
        const moving = slide(square);
        return (
          <g
            key={square}
            transform={`translate(${c.x} ${c.y})`}
            data-testid={`${testId}-piece-${square}`}
            data-owner={seat}
            data-king={piece === 2 || piece === 4 ? "true" : "false"}
          >
            <g
              class={`ck-piece${moving ? " ck-slide" : ""}${square === active ? " ck-lifted" : ""}${lit ? " ck-can" : ""}`}
              style={moving}
            >
              <Checker seat={seat} king={piece === 2 || piece === 4} r={r} />
            </g>
          </g>
        );
      })}
      {targets.map((square) => {
        const c = squareCentre(layout, square);
        return (
          <circle
            key={`dot-${square}`}
            class={`ck-dot${hover === square ? " ck-dot--hover" : ""}`}
            data-testid={`${testId}-dot-${square}`}
            cx={c.x}
            cy={c.y}
            r={cell * (hover === square ? 0.2 : 0.14)}
          />
        );
      })}
    </svg>
  );
}
