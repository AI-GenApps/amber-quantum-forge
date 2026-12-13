// biome-ignore-all lint/a11y/useSemanticElements: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noNoninteractiveElementToInteractiveRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noSvgWithoutTitle: the svg board is an ARIA grid whose cells are focusable svg groups
// biome-ignore-all lint/a11y/noStaticElementInteractions: svg group acting as a grid cell
import { type Piece, squareName } from "@web-games/chess-core";
import { useState } from "preact/hooks";
import { squareLabel } from "../../a11y/labels";
import { useSettingsView } from "../../app/hooks";
import {
  BOARD_UNITS,
  isLightSquare,
  type KeyMove,
  moveFocus,
  squareOrigin,
} from "../../board/layout";
import { Coordinates } from "../../board/marks";
import { PieceGlyph } from "../../board/pieces/PieceGlyph";
import { type BoardStyle, resolveBoardStyle } from "../../board/themes";
import { t } from "../../strings";

const FILES = "abcdefgh";
const ARROWS = new Set<string>(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const ORDER = Array.from({ length: 64 }, (_, index) => index);

export interface StartBoardProps {
  /** The pieces of the start position, by square (a1 = 0). */
  readonly board: readonly Piece[];
  /** Squares whose piece was taken off: shown faded so a tap can put it back. */
  readonly removed?: ReadonlySet<number>;
  /** Tapping a square (Balance Game editor); without it the board only shows. */
  readonly onSquare?: ((square: number) => void) | undefined;
  /** Squares the editor may not change (the kings). */
  readonly locked?: (square: number) => boolean;
  readonly label: string;
  readonly kind: string;
}

const frameVars = (style: BoardStyle): Record<string, string> => ({
  "--ch-frame-a": style.palette.frame,
  "--ch-frame-b": style.palette.frameAlt ?? style.palette.frame,
  "--ch-frame-edge": style.palette.hairline,
});

/** A small board that shows a start position; with `onSquare` it is the Balance Game editor. */
export function StartBoard(props: StartBoardProps) {
  const settings = useSettingsView();
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const [focus, setFocus] = useState(0);
  const interactive = props.onSquare !== undefined;
  const thick = style.highContrast;
  const removed = props.removed ?? new Set<number>();
  const press = (square: number): void => {
    if (props.locked?.(square) === true) return;
    props.onSquare?.(square);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (ARROWS.has(event.key)) {
      event.preventDefault();
      const next = moveFocus(focus, event.key as KeyMove, false);
      setFocus(next);
      (event.currentTarget as SVGElement | null)
        ?.querySelector<SVGElement>(`[data-square="${squareName(next)}"]`)
        ?.focus();
    } else if (interactive && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      press(focus);
    }
  };
  return (
    <div
      class="ch-board-frame ch-start-frame"
      data-frame={style.palette.id}
      data-lattice={style.palette.frameAlt === undefined ? "false" : "true"}
      style={frameVars(style)}
    >
      <div class="ch-board-wrap">
        <svg
          class="ch-board ch-start-board"
          data-start-board={props.kind}
          data-editable={interactive ? "true" : "false"}
          viewBox={`0 0 ${BOARD_UNITS} ${BOARD_UNITS}`}
          role="grid"
          aria-label={props.label}
          aria-rowcount={8}
          aria-colcount={8}
          onKeyDown={onKeyDown}
        >
          <rect width={BOARD_UNITS} height={BOARD_UNITS} fill={style.palette.frame} />
          {ORDER.map((index) => {
            const square = (7 - (index >> 3)) * 8 + (index & 7);
            const origin = squareOrigin(square, false);
            const light = isLightSquare(square);
            const piece = props.board[square] ?? 0;
            const gone = removed.has(square);
            const canTap = interactive && piece !== 0 && props.locked?.(square) !== true;
            const label = gone
              ? t("passplay.handicap.removedSquare", { square: squareLabel(square, piece) })
              : canTap
                ? t("passplay.handicap.removableSquare", { square: squareLabel(square, piece) })
                : squareLabel(square, piece);
            return (
              <g
                key={square}
                role="gridcell"
                data-square={squareName(square)}
                data-removed={gone ? "true" : "false"}
                aria-label={label}
                tabindex={interactive && focus === square ? 0 : -1}
                transform={`translate(${origin.x} ${origin.y})`}
                onFocus={() => setFocus(square)}
                onClick={canTap ? () => press(square) : undefined}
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
                {gone ? (
                  <rect
                    class="ch-start-removed"
                    x={6}
                    y={6}
                    width={88}
                    height={88}
                    fill="none"
                    stroke={style.palette.hairline}
                    stroke-width={5}
                    stroke-dasharray="12 9"
                  />
                ) : null}
                {piece === 0 ? null : (
                  <g
                    class="ch-start-piece"
                    data-start-piece={squareName(square)}
                    opacity={gone ? 0.28 : 1}
                  >
                    <PieceGlyph piece={piece} paint={style.pieces} x={0} y={0} thick={thick} />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
