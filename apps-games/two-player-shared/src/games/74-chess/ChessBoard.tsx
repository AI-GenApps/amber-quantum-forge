import { pieceColor, pieceType, WHITE } from "@web-games/chess-core";
import { otherSeat, type Point, type Seat } from "@web-games/two-player-core";
import type { ChessView } from "@web-games/two-player-core/games/74-chess";
import { fill } from "../../i18n";
import { seatName } from "../../shell/seats";
import { type ChessLayout, cellOf, displayOf, squareName, tileOrigin } from "./geometry";
import { text } from "./messages";
import { PieceGlyph } from "./PieceGlyph";

/** Ids for styles and tests; players read `text.pieces`. */
export const PIECE_NAMES: Readonly<Record<number, string>> = {
  1: "pawn",
  2: "knight",
  3: "bishop",
  4: "rook",
  5: "queen",
  6: "king",
};

/** The seat that owns a piece: the seat that plays White owns the white pieces. */
export const ownerOf = (view: Pick<ChessView, "white">, piece: number): Seat =>
  pieceColor(piece) === WHITE ? view.white : otherSeat(view.white);

export interface ChessBoardProps {
  view: ChessView;
  layout: ChessLayout;
  seat: Seat;
  bottomWhite: boolean;
  /** The square of the piece the seat has picked up, or null. */
  selected: number | null;
  /** Squares the picked-up piece may go to. */
  targets: readonly number[];
  /** Squares among the targets that take a piece. */
  captures: ReadonlySet<number>;
  /** A piece held under a finger, drawn at the finger's point. */
  drag: { square: number; point: Point } | null;
  animate: boolean;
}

/** One seat's board: teal and off-white squares, the code-drawn pieces and the move hints. */
export function ChessBoard({
  view,
  layout,
  seat,
  bottomWhite,
  selected,
  targets,
  captures,
  drag,
  animate,
}: ChessBoardProps) {
  const { square: size } = layout;
  const { position, last } = view;
  const checked = view.status.kind === "check" ? (position.kings[position.turn] ?? null) : null;
  const tile = (sq: number): Point => tileOrigin(layout, displayOf(sq, bottomWhite));
  const squares = Array.from({ length: 64 }, (_, sq) => sq);

  return (
    <svg
      class="chs-board"
      data-testid={`chs-board-${seat}`}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={fill(bottomWhite ? text.board : text.boardBlack, { name: seatName(seat) })}
    >
      <rect
        class="chs-frame"
        x={layout.left - 6}
        y={layout.boardTop - 6}
        width={size * 8 + 12}
        height={size * 8 + 12}
        rx={10}
      />
      {squares.map((sq) => {
        const at = tile(sq);
        const { x: file, y: rank } = cellOf(sq);
        return (
          <rect
            key={sq}
            class={(file + rank) % 2 === 0 ? "chs-sq chs-sq--dark" : "chs-sq chs-sq--light"}
            data-testid={`chs-sq-${seat}-${squareName(sq)}`}
            x={at.x}
            y={at.y}
            width={size}
            height={size}
          />
        );
      })}
      {last === null
        ? null
        : [last.from, last.to].map((sq) => (
            <rect
              key={`last-${sq}`}
              class="chs-last"
              data-testid={`chs-last-${seat}-${squareName(sq)}`}
              x={tile(sq).x}
              y={tile(sq).y}
              width={size}
              height={size}
            />
          ))}
      {selected === null ? null : (
        <rect
          class="chs-select"
          data-testid={`chs-select-${seat}`}
          x={tile(selected).x + 2}
          y={tile(selected).y + 2}
          width={size - 4}
          height={size - 4}
          rx={6}
        />
      )}
      {checked === null ? null : (
        <rect
          class={animate ? "chs-check chs-check--pulse" : "chs-check"}
          data-testid={`chs-check-${seat}`}
          x={tile(checked).x}
          y={tile(checked).y}
          width={size}
          height={size}
        />
      )}
      {squares.map((sq) => {
        const piece = position.board[sq] ?? 0;
        if (piece === 0) return null;
        const at = tile(sq);
        const landed = animate && last !== null && last.to === sq;
        return (
          <PieceGlyph
            key={landed ? `${sq}-${view.keys.length}` : sq}
            type={pieceType(piece)}
            seat={ownerOf(view, piece)}
            x={at.x}
            y={at.y}
            square={size}
            opacity={drag?.square === sq ? 0.3 : 1}
            className={landed ? "chs-piece--landed" : ""}
            data={{
              "data-testid": `chs-piece-${seat}-${squareName(sq)}`,
              "data-owner": ownerOf(view, piece),
              "data-kind": PIECE_NAMES[pieceType(piece)] ?? "piece",
            }}
          />
        );
      })}
      {targets.map((sq) => {
        const at = tile(sq);
        const cx = at.x + size / 2;
        const cy = at.y + size / 2;
        return captures.has(sq) ? (
          <circle
            key={`hint-${sq}`}
            class="chs-hint chs-hint--capture"
            data-testid={`chs-hint-${seat}-${squareName(sq)}`}
            cx={cx}
            cy={cy}
            r={size * 0.42}
            stroke-width={size * 0.1}
          />
        ) : (
          <circle
            key={`hint-${sq}`}
            class="chs-hint chs-hint--move"
            data-testid={`chs-hint-${seat}-${squareName(sq)}`}
            cx={cx}
            cy={cy}
            r={size * 0.15}
          />
        );
      })}
      {drag === null ? null : (
        <PieceGlyph
          type={pieceType(position.board[drag.square] ?? 0)}
          seat={ownerOf(view, position.board[drag.square] ?? 0)}
          x={drag.point.x - size * 0.6}
          y={drag.point.y - size * 0.75}
          square={size * 1.2}
          className="chs-piece--held"
          data={{ "data-testid": `chs-held-${seat}` }}
        />
      )}
    </svg>
  );
}
