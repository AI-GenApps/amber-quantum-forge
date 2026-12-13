import { BOARD_SIZE, CATALYST, CELL_COUNT, ELEMENTS } from "@web-games/element-forge-core";
import type { CSSProperties } from "preact";
import { tileLabel } from "../a11y/labels";
import { TileArt } from "../art/TileArt";
import { t } from "../strings";
import type { BoardModel, TileView } from "./tiles";
import type { SwipeHandlers } from "./useBoardInput";

/** A burst of ember sparks where a merge happened. Pure decoration: it is hidden from screen readers. */
export interface Burst {
  readonly key: string;
  readonly cell: number;
  readonly tier: number;
  readonly catalyst: boolean;
}

export interface BoardProps {
  readonly model: BoardModel;
  readonly bursts: readonly Burst[];
  /** Show the element name on each tile (colour-blind friendly mode). */
  readonly showNames: boolean;
  readonly handlers: SwipeHandlers;
}

const vars = (values: Record<string, string | number>): CSSProperties => values;

const place = (cell: number): Record<string, number> => ({
  "--r": Math.floor(cell / BOARD_SIZE),
  "--c": cell % BOARD_SIZE,
});

function Tile({ tile, showNames }: { readonly tile: TileView; readonly showNames: boolean }) {
  const catalyst = tile.value === CATALYST;
  const tier = tile.value - 1;
  const key = catalyst ? "catalyst" : String(tier);
  const name = catalyst ? t("book.catalyst") : (ELEMENTS[tier]?.name ?? "");
  return (
    <div
      class="ef-tile"
      data-tile="true"
      data-cell={tile.cell}
      data-tier={catalyst ? "catalyst" : tier}
      data-entrance={tile.entrance}
      data-absorbed={tile.absorbed ? "true" : "false"}
      role="img"
      aria-hidden={tile.absorbed ? "true" : undefined}
      aria-label={tileLabel(tile.value, tile.cell)}
      style={vars({
        ...place(tile.cell),
        "--fill": `var(--ef-tile-${key})`,
        "--ink": `var(--ef-ink-${key})`,
      })}
    >
      <TileArt tier={catalyst ? -1 : tier} />
      {showNames ? <span class="ef-tile__name">{name}</span> : null}
    </div>
  );
}

function BurstView({ burst }: { readonly burst: Burst }) {
  const sparks = burst.tier >= 5 ? 12 : 8;
  return (
    <div
      class="ef-burst"
      data-catalyst={burst.catalyst ? "true" : "false"}
      aria-hidden="true"
      style={vars({ ...place(burst.cell), "--dist": `${30 + burst.tier * 3}px` })}
    >
      <span class="ef-burst__ring" />
      {Array.from({ length: sparks }, (_, index) => (
        <i key={index} style={vars({ "--a": `${(index * 360) / sparks}deg` })} />
      ))}
    </div>
  );
}

/** The 4 by 4 forge: empty slots, the sliding tiles and the merge sparks. */
export function Board({ model, bursts, showNames, handlers }: BoardProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: the board is one labelled region, not a form group
    <div
      class="ef-board"
      role="group"
      aria-label={t("game.board")}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focus shows keyboard players where the arrow keys act
      tabIndex={0}
      data-board="true"
      {...handlers}
    >
      <div class="ef-board__slots" aria-hidden="true">
        {Array.from({ length: CELL_COUNT }, (_, index) => (
          <span key={index} />
        ))}
      </div>
      <div class="ef-board__tiles">
        {model.tiles.map((tile) => (
          <Tile key={tile.id} tile={tile} showNames={showNames} />
        ))}
        {bursts.map((burst) => (
          <BurstView key={burst.key} burst={burst} />
        ))}
      </div>
    </div>
  );
}
