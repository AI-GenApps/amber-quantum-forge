// biome-ignore-all lint/a11y/noAriaHiddenOnFocusable: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/useSemanticElements: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noSvgWithoutTitle: the svg board is an ARIA grid whose cells are focusable svg groups
import {
  type Color,
  type Move,
  MoveFlag,
  type Position,
  pieceAt,
  type Square,
  squareName,
} from "@web-games/chess-core";
import type { Animatable, Motion } from "@web-games/kit";
import { useEffect } from "preact/hooks";
import { destinationsOf } from "./input";
import { BOARD_UNITS, cellSquare, isLightSquare, squareCentre, squareOrigin } from "./layout";
import { CaptureRing, CheckRing, FocusRing, HintArrow, LegalDot, SelectMark } from "./marks";
import { PieceGlyph } from "./pieces/PieceGlyph";
import { BoardSquare } from "./Square";
import { type BoardStyle, CHECK_PAINT, MARK_PAINT } from "./themes";
import { useBoardInput } from "./useBoardInput";

export interface SquarePair {
  readonly from: Square;
  readonly to: Square;
}

export interface SlideRequest extends SquarePair {
  readonly key: number;
}

export interface BoardProps {
  readonly position: Position;
  readonly flipped: boolean;
  readonly style: BoardStyle;
  readonly showCoordinates: boolean;
  readonly showLegalMoves: boolean;
  readonly legal: readonly Move[];
  readonly selectableColor: Color | null;
  readonly autoQueen: boolean;
  readonly lastMove: SquarePair | null;
  readonly checkSquare: Square | null;
  readonly hintFrom: Square | null;
  readonly hintArrow: SquarePair | null;
  readonly slide: SlideRequest | null;
  readonly motion: Motion | null;
  readonly label: string;
  readonly resetKey: string | number;
  readonly onMove: (move: Move) => void;
  readonly onPromote: (from: Square, to: Square, moves: readonly Move[]) => void;
  readonly onIllegal?: (from: Square, to: Square) => void;
  readonly onSelect?: (square: Square) => void;
}

const FILES = "abcdefgh";

const isEnPassant = (legal: readonly Move[], from: Square | null, to: Square): boolean =>
  from !== null &&
  legal.some(
    (move) => move.from === from && move.to === to && (move.flags & MoveFlag.EnPassant) !== 0,
  );

export function Board(props: BoardProps) {
  const { position, flipped, style } = props;
  const thick = style.highContrast;
  const { svg, input, drag, keyboard, handlers, onFocusSquare } = useBoardInput({
    board: position.board,
    legal: props.legal,
    selectableColor: props.selectableColor,
    autoQueen: props.autoQueen,
    flipped,
    resetKey: props.resetKey,
    onMove: props.onMove,
    onPromote: props.onPromote,
    ...(props.onIllegal ? { onIllegal: props.onIllegal } : {}),
    ...(props.onSelect ? { onSelect: props.onSelect } : {}),
  });

  const slide = props.slide;
  const motion = props.motion;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new slide key plays one tween
  useEffect(() => {
    if (slide === null || motion === null) return;
    const piece = svg.current?.querySelector(`[data-piece-square="${squareName(slide.to)}"]`);
    if (!piece) return;
    const from = squareOrigin(slide.from, flipped);
    const to = squareOrigin(slide.to, flipped);
    void motion.tween(
      piece as unknown as Animatable,
      [
        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
        { transform: "translate(0px, 0px)" },
      ],
      { duration: 180 },
    );
  }, [slide?.key]);

  const destinations = props.showLegalMoves ? destinationsOf(props.legal, input.selected) : [];
  const ordered: Square[] = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) ordered.push(cellSquare(col, row, flipped));
  }
  const bottomRow = (square: Square): boolean => squareOrigin(square, flipped).y === 700;
  const leftColumn = (square: Square): boolean => squareOrigin(square, flipped).x === 0;
  const dragged = drag !== null && input.drag?.active ? input.drag.from : null;
  const draggedPiece = dragged === null ? 0 : pieceAt(position.board, dragged);
  const last = props.lastMove;

  return (
    <svg
      ref={svg}
      class="ch-board"
      data-board="true"
      data-flipped={flipped ? "true" : "false"}
      viewBox={`0 0 ${BOARD_UNITS} ${BOARD_UNITS}`}
      role="grid"
      aria-label={props.label}
      aria-rowcount={8}
      aria-colcount={8}
      onPointerDown={handlers.onPointerDown}
      onPointerMove={handlers.onPointerMove}
      onPointerUp={handlers.onPointerUp}
      onPointerCancel={handlers.onPointerCancel}
      onKeyDown={handlers.onKeyDown}
    >
      <rect width={BOARD_UNITS} height={BOARD_UNITS} fill={style.palette.frame} />
      <g class="ch-squares">
        {ordered.map((square) => {
          const origin = squareOrigin(square, flipped);
          return (
            <BoardSquare
              key={square}
              square={square}
              x={origin.x}
              y={origin.y}
              light={isLightSquare(square)}
              piece={pieceAt(position.board, square)}
              style={style}
              tabbable={input.focus === square}
              selected={input.selected === square}
              lastMove={last !== null && (last.from === square || last.to === square)}
              hint={props.hintFrom === square}
              file={props.showCoordinates && bottomRow(square) ? (FILES[square & 7] ?? null) : null}
              rank={props.showCoordinates && leftColumn(square) ? String((square >> 3) + 1) : null}
              onFocus={onFocusSquare}
            />
          );
        })}
      </g>
      <g class="ch-pieces" aria-hidden="true">
        {ordered.map((square) => {
          const piece = pieceAt(position.board, square);
          if (piece === 0) return null;
          const origin = squareOrigin(square, flipped);
          return (
            <g key={square} data-piece-square={squareName(square)}>
              <PieceGlyph
                piece={piece}
                paint={style.pieces}
                x={origin.x}
                y={origin.y}
                dim={dragged === square}
                thick={thick}
              />
            </g>
          );
        })}
      </g>
      <g class="ch-marks" aria-hidden="true">
        {input.selected === null ? null : (
          <g
            transform={`translate(${squareOrigin(input.selected, flipped).x} ${squareOrigin(input.selected, flipped).y})`}
          >
            <SelectMark paint={MARK_PAINT} thick={thick} />
          </g>
        )}
        {destinations.map((square) => {
          const origin = squareOrigin(square, flipped);
          const capture =
            pieceAt(position.board, square) !== 0 ||
            isEnPassant(props.legal, input.selected, square);
          return (
            <g
              key={square}
              data-mark-square={squareName(square)}
              transform={`translate(${origin.x} ${origin.y})`}
            >
              {capture ? (
                <CaptureRing paint={MARK_PAINT} thick={thick} />
              ) : (
                <LegalDot paint={MARK_PAINT} thick={thick} />
              )}
            </g>
          );
        })}
        {props.checkSquare === null ? null : (
          <g
            data-mark-square={squareName(props.checkSquare)}
            transform={`translate(${squareOrigin(props.checkSquare, flipped).x} ${squareOrigin(props.checkSquare, flipped).y})`}
          >
            <CheckRing paint={CHECK_PAINT} thick={thick} />
          </g>
        )}
        {props.hintArrow === null ? null : (
          <HintArrow
            from={squareCentre(props.hintArrow.from, flipped)}
            to={squareCentre(props.hintArrow.to, flipped)}
            paint={MARK_PAINT}
            thick={thick}
          />
        )}
        {keyboard ? (
          <g
            transform={`translate(${squareOrigin(input.focus, flipped).x} ${squareOrigin(input.focus, flipped).y})`}
          >
            <FocusRing thick={thick} />
          </g>
        ) : null}
      </g>
      {drag !== null && draggedPiece !== 0 ? (
        <g class="ch-drag" aria-hidden="true">
          <PieceGlyph
            piece={draggedPiece}
            paint={style.pieces}
            x={drag.x - 50}
            y={drag.y - 62}
            ghost
            thick={thick}
          />
        </g>
      ) : null}
    </svg>
  );
}
