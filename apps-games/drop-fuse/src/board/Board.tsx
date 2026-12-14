import { COLS, ROWS } from "@web-games/drop-fuse-core";
import { useRef } from "preact/hooks";
import { columnLabel } from "../a11y/labels";
import { t } from "../strings";
import { FxLayer } from "./FxLayer";
import { stepColumn } from "./input";
import type { BoardView } from "./player";
import { Tile } from "./Tile";

export interface ColumnInfo {
  readonly filled: number;
  readonly overflows: boolean;
  /** Label suffix for the preview: what a drop here would do. */
  readonly hint: string | null;
}

export interface BoardProps {
  readonly view: BoardView;
  readonly nextTier: number;
  readonly columns: readonly ColumnInfo[];
  readonly preview: number | null;
  readonly previewTier: number | null;
  readonly previewRow: number;
  readonly disabled: boolean;
  readonly danger: boolean;
  readonly onPreview: (column: number | null) => void;
  readonly onDrop: (column: number) => void;
}

const COLUMNS = Array.from({ length: COLS }, (_, i) => i);
const CELLS = Array.from({ length: COLS * ROWS }, (_, i) => i);

/** The 5 x 7 well: cells, tiles on CSS transforms, effects, and five column buttons on top. */
export function Board(props: BoardProps) {
  const { view, preview, disabled } = props;
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const focusColumn = (column: number): void => buttons.current[column]?.focus();

  return (
    <div class="df-well" data-danger={props.danger} data-busy={view.busy}>
      <section class="df-board" aria-label={t("game.board")}>
        <div class="df-cells" aria-hidden="true">
          {CELLS.map((cell) => (
            <i key={cell} data-lit={preview !== null && cell % COLS === preview} />
          ))}
        </div>
        {preview !== null && props.previewTier !== null && !disabled ? (
          <div
            class="df-ghost"
            aria-hidden="true"
            style={{
              "--c": preview,
              "--r": Math.min(props.previewRow, ROWS - 1),
              "--bg": `var(--df-t${props.previewTier})`,
            }}
          />
        ) : null}
        <ul class="df-tiles" aria-label={t("game.tiles")}>
          {view.tiles.map((tile) => (
            <Tile key={tile.id} tile={tile} />
          ))}
        </ul>
        <FxLayer items={view.fx} />
        <div class="df-columns">
          {COLUMNS.map((column) => {
            const info = props.columns[column] as ColumnInfo;
            return (
              <button
                key={column}
                type="button"
                class="df-column"
                data-column={column}
                data-active={preview === column}
                data-overflow={info.overflows}
                disabled={disabled}
                ref={(element) => {
                  buttons.current[column] = element;
                }}
                aria-label={columnLabel(column, info.filled, props.nextTier, info.hint)}
                onClick={() => props.onDrop(column)}
                onPointerDown={() => props.onPreview(column)}
                onPointerEnter={() => props.onPreview(column)}
                onPointerLeave={() => props.onPreview(null)}
                onPointerCancel={() => props.onPreview(null)}
                onPointerUp={(event) => {
                  if (event.pointerType !== "mouse") props.onPreview(null);
                }}
                onFocus={() => props.onPreview(column)}
                onBlur={() => props.onPreview(null)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    focusColumn(stepColumn(column, event.key === "ArrowLeft" ? -1 : 1));
                  }
                }}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
