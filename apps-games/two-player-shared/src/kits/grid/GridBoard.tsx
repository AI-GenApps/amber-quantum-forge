import type { Board, Coord } from "@web-games/two-player-core/kits/grid";
import { cellAt, coordKey, sameCoord } from "@web-games/two-player-core/kits/grid";
import type { ComponentChildren } from "preact";
import "./grid.css";
import { fill } from "../../i18n";
import { gridText } from "../messages/grid";

/** Side of one cell in the board's own drawing units. `renderCell` draws inside 0 to CELL. */
export const CELL = 100;

export type HighlightKind = "select" | "source" | "target" | "last" | "win" | "danger";

export interface CellHighlight {
  readonly at: Coord;
  readonly kind: HighlightKind;
}

export interface GridBoardProps<T> {
  board: Board<T>;
  /** SVG children for one cell, drawn in a 100 by 100 box with the cell's top-left at the origin. */
  renderCell?(value: T, at: Coord): ComponentChildren;
  highlights?: readonly CellHighlight[];
  /** Cells that react to taps. `"all"` (default) makes every cell a tap target. */
  tappable?: readonly Coord[] | "all";
  onCellTap?(at: Coord): void;
  /** True while it is not this seat's turn (or a bot plays it): nothing reacts. */
  disabled?: boolean;
  /** Two-tone cell background. Default true. */
  checker?: boolean;
  /** Accessible name of the whole board. */
  label?: string;
  /** Accessible name of one cell, for screen readers and tests. */
  cellLabel?(value: T, at: Coord): string;
  testId?: string;
}

const defaultCellLabel = (_: unknown, at: Coord): string =>
  fill(gridText.cell, { row: at.y + 1, column: at.x + 1 });

/**
 * An SVG grid with a drawn piece layer, highlights and one tap target per active cell. It is
 * seat-agnostic: the split screen turns seat 2's copy half a turn, so the same markup is upright
 * for both players. The svg is marked `data-native` so the seat zone leaves its taps alone.
 */
export function GridBoard<T>({
  board,
  renderCell,
  highlights = [],
  tappable = "all",
  onCellTap,
  disabled = false,
  checker = true,
  label = gridText.board,
  cellLabel = defaultCellLabel,
  testId = "grid-board",
}: GridBoardProps<T>) {
  const active = new Set(tappable === "all" ? undefined : tappable.map(coordKey));
  const isActive = (at: Coord): boolean =>
    !disabled && onCellTap !== undefined && (tappable === "all" || active.has(coordKey(at)));
  const cells = board.cells.map((_, i) => ({ x: i % board.width, y: Math.floor(i / board.width) }));

  return (
    // biome-ignore lint/a11y/useSemanticElements: an svg board has no fieldset equivalent; the group names it
    <svg
      class="grid-board"
      data-native="true"
      data-testid={testId}
      data-disabled={disabled ? "true" : undefined}
      viewBox={`0 0 ${board.width * CELL} ${board.height * CELL}`}
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label={label}
    >
      {cells.map((at) => {
        const value = cellAt(board, at);
        return (
          <g
            key={coordKey(at)}
            transform={`translate(${at.x * CELL} ${at.y * CELL})`}
            data-testid={`${testId}-cell-${at.x}-${at.y}`}
          >
            <rect
              class={`grid-cell${checker && (at.x + at.y) % 2 === 1 ? " grid-cell--alt" : ""}`}
              width={CELL}
              height={CELL}
            />
            {renderCell?.(value, at)}
          </g>
        );
      })}
      {highlights.map((h) => (
        <g
          key={`${h.kind}-${coordKey(h.at)}`}
          class={`grid-hl grid-hl--${h.kind}`}
          transform={`translate(${h.at.x * CELL} ${h.at.y * CELL})`}
          pointer-events="none"
          data-testid={`${testId}-hl-${h.kind}-${h.at.x}-${h.at.y}`}
        >
          {h.kind === "target" || h.kind === "source" ? (
            <circle cx={CELL / 2} cy={CELL / 2} r={h.kind === "target" ? 14 : 40} />
          ) : (
            <rect x={4} y={4} width={CELL - 8} height={CELL - 8} rx={10} />
          )}
        </g>
      ))}
      {cells.filter(isActive).map((at) => (
        // biome-ignore lint/a11y/useSemanticElements: svg cannot hold a button element; role and key handling stand in
        <rect
          key={`tap-${coordKey(at)}`}
          class="grid-tap"
          x={at.x * CELL}
          y={at.y * CELL}
          width={CELL}
          height={CELL}
          role="button"
          tabIndex={0}
          aria-label={cellLabel(cellAt(board, at), at)}
          data-testid={`${testId}-tap-${at.x}-${at.y}`}
          onClick={() => onCellTap?.(at)}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onCellTap?.(at);
            }
          }}
        />
      ))}
    </svg>
  );
}

/** True when `at` carries a highlight of `kind`; handy for views that restyle a piece. */
export const isHighlighted = (
  highlights: readonly CellHighlight[],
  at: Coord,
  kind: HighlightKind,
): boolean => highlights.some((h) => h.kind === kind && sameCoord(h.at, at));
