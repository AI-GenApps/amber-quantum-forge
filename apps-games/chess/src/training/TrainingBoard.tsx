// biome-ignore-all lint/a11y/useSemanticElements: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noSvgWithoutTitle: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noStaticElementInteractions: svg group acting as a grid cell
import { type Piece, type SquareResult, squareName } from "@web-games/chess-core";
import { useState } from "preact/hooks";
import { squareLabel } from "../a11y/labels";
import { useSettingsView } from "../app/hooks";
import { BOARD_UNITS, isLightSquare, type KeyMove, moveFocus, squareOrigin } from "../board/layout";
import { Coordinates } from "../board/marks";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import { type BoardStyle, resolveBoardStyle } from "../board/themes";
import { t } from "../strings";
import type { Squares } from "./board-edit";
import { SquareMark } from "./SquareMark";

const FILES = "abcdefgh";
const ARROWS = new Set<string>(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

interface TrainingBoardProps {
  readonly board: Squares;
  readonly label: string;
  /** Rebuild input; without it the board only shows. */
  readonly onSquare?: ((square: number) => void) | undefined;
  /** Analysis marks by square. */
  readonly results?: ReadonlyMap<number, SquareResult> | undefined;
  /** The pieces fade out (the memorise phase ending). */
  readonly fading?: boolean | undefined;
  readonly phase: string;
}

const frameVars = (style: BoardStyle): Record<string, string> => ({
  "--ch-frame-a": style.palette.frame,
  "--ch-frame-b": style.palette.frameAlt ?? style.palette.frame,
  "--ch-frame-edge": style.palette.hairline,
});

const cellLabel = (square: number, piece: Piece, result: SquareResult | undefined): string => {
  if (result === undefined) return squareLabel(square, piece);
  const shown = result.status === "missing" ? result.expected : piece;
  return t("training.squareResult", {
    square: squareLabel(square, shown),
    status: t(STATUS_KEYS[result.status]),
  });
};

export const STATUS_KEYS = {
  correct: "training.status.correct",
  "wrong-piece": "training.status.wrong",
  missing: "training.status.missing",
  extra: "training.status.extra",
} as const;

const ORDER = Array.from({ length: 64 }, (_, index) => index);

export function TrainingBoard(props: TrainingBoardProps) {
  const settings = useSettingsView();
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const [focus, setFocus] = useState(0);
  const interactive = props.onSquare !== undefined;
  const thick = style.highContrast;
  const onKeyDown = (event: KeyboardEvent): void => {
    if (ARROWS.has(event.key)) {
      event.preventDefault();
      const next = moveFocus(focus, event.key as KeyMove, false);
      setFocus(next);
      const root = (event.currentTarget as SVGElement | null)?.querySelector<SVGElement>(
        `[data-square="${squareName(next)}"]`,
      );
      root?.focus();
      return;
    }
    if (interactive && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      props.onSquare?.(focus);
    }
  };
  return (
    <div
      class="ch-board-frame ch-train-frame"
      data-frame={style.palette.id}
      data-lattice={style.palette.frameAlt === undefined ? "false" : "true"}
      style={frameVars(style)}
    >
      <div class="ch-board-wrap">
        <svg
          class="ch-board ch-train-board"
          data-train-board={props.phase}
          data-fading={props.fading === true ? "true" : "false"}
          viewBox={`0 0 ${BOARD_UNITS} ${BOARD_UNITS}`}
          role="grid"
          aria-label={props.label}
          aria-rowcount={8}
          aria-colcount={8}
          onKeyDown={onKeyDown}
        >
          <rect width={BOARD_UNITS} height={BOARD_UNITS} fill={style.palette.frame} />
          {ORDER.map((index) => {
            // Row-major from the top-left: white at the bottom.
            const square = (7 - (index >> 3)) * 8 + (index & 7);
            const origin = squareOrigin(square, false);
            const light = isLightSquare(square);
            const piece = props.board[square] ?? 0;
            const result = props.results?.get(square);
            return (
              <g
                key={square}
                role="gridcell"
                data-square={squareName(square)}
                data-status={result?.status}
                aria-label={cellLabel(square, piece, result)}
                tabindex={interactive && focus === square ? 0 : -1}
                transform={`translate(${origin.x} ${origin.y})`}
                onFocus={() => setFocus(square)}
                onClick={interactive ? () => props.onSquare?.(square) : undefined}
              >
                <rect
                  class="ch-square"
                  width={100}
                  height={100}
                  fill={light ? style.palette.light : style.palette.dark}
                />
                {settings.showCoordinates && (square >> 3 === 0 || (square & 7) === 0) ? (
                  <Coordinates
                    palette={style.palette}
                    light={light}
                    file={square >> 3 === 0 ? (FILES[square & 7] ?? null) : null}
                    rank={(square & 7) === 0 ? String((square >> 3) + 1) : null}
                  />
                ) : null}
                {result === undefined ? null : <SquareMark status={result.status} />}
                {piece === 0 ? null : (
                  <g class="ch-train-piece" data-train-piece={squareName(square)}>
                    <PieceGlyph piece={piece} paint={style.pieces} x={0} y={0} thick={thick} />
                  </g>
                )}
                {result?.status === "missing" ? (
                  <g class="ch-train-ghost" opacity={0.5} data-train-ghost={squareName(square)}>
                    <PieceGlyph
                      piece={result.expected}
                      paint={style.pieces}
                      x={0}
                      y={0}
                      ghost
                      thick={thick}
                    />
                  </g>
                ) : null}
                {result === undefined ? null : <SquareMark status={result.status} badge />}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
