import { ICE, LOCK, STONE } from "@web-games/merge-trails-core";
import type { ComponentChildren, Ref } from "preact";
import { artUrl, tileSlot } from "../art/slots";
import { type Palette, tileColour } from "../theme/palette";
import { KeyGlyph, LockGlyph } from "./glyphs";
import { cellLabel } from "./labels";
import type { Effect, Tile } from "./tiles";

export interface BoardViewProps {
  readonly size: number;
  /** The board's cells: obstacles are drawn from here, tiles come from `tiles`. */
  readonly cells: readonly number[];
  readonly tiles: readonly Tile[];
  readonly effects?: readonly Effect[];
  readonly palette: Palette;
  readonly label: string;
  readonly boardRef?: Ref<HTMLDivElement>;
  readonly mini?: boolean;
  readonly children?: ComponentChildren;
}

const position = (cell: number, size: number) => ({
  "--c": String(cell % size),
  "--r": String(Math.floor(cell / size)),
});

const OBSTACLE_CLASS: Readonly<Record<number, string>> = {
  [STONE]: "stone",
  [ICE]: "ice",
  [LOCK]: "lock",
};

function Cell({ cell, index, size }: { cell: number; index: number; size: number }) {
  const kind = OBSTACLE_CLASS[cell];
  if (!kind) return <div class="mt-cell" aria-hidden="true" />;
  return (
    <div class={`mt-cell mt-cell--${kind}`} role="img" aria-label={cellLabel(cell, index, size)}>
      {cell === LOCK ? <LockGlyph /> : null}
    </div>
  );
}

function TileView({ tile, size, palette }: { tile: Tile; size: number; palette: Palette }) {
  const colour = tileColour(tile.tier, palette);
  const ghost = tile.phase === "ghost";
  const art = artUrl(tileSlot(tile.tier));
  return (
    <div
      class={`mt-tile mt-tile--${tile.phase}`}
      style={position(tile.cell, size)}
      {...(ghost
        ? { "aria-hidden": "true" }
        : { role: "img", "aria-label": cellLabel(tile.tier, tile.cell, size) })}
    >
      <div
        class="mt-face"
        data-tier={tile.tier}
        data-pattern={tile.tier % 4}
        style={{ background: colour.bg, color: colour.fg }}
      >
        {art ? <img class="mt-art" src={art} alt="" draggable={false} /> : null}
        {tile.tier > 12 ? <KeyGlyph /> : <span class="mt-num">{tile.tier}</span>}
      </div>
    </div>
  );
}

function EffectView({ effect, size }: { effect: Effect; size: number }) {
  const big = effect.kind === "merge" && effect.tier >= 6;
  return (
    <div
      class={`mt-fx mt-fx--${effect.kind}${big ? " mt-fx--big" : ""}`}
      style={position(effect.cell, size)}
      aria-hidden="true"
    >
      <span class="mt-fx__ring" />
      <span class="mt-fx__sparks" />
    </div>
  );
}

/** Renders a board: cells (with obstacles), sliding tiles and short effects. No input here. */
export function BoardView(props: BoardViewProps) {
  const { size, cells, tiles, effects = [], palette, label, boardRef, mini = false } = props;
  return (
    // biome-ignore lint/a11y/useSemanticElements: the board is a div grid; a fieldset would add form semantics
    <div
      {...(boardRef ? { ref: boardRef } : {})}
      class={`mt-board${mini ? " mt-board--mini" : ""}`}
      style={{ "--n": String(size) }}
      role="group"
      aria-label={label}
      data-size={size}
      data-palette={palette}
    >
      <div class="mt-cells">
        {cells.map((cell, index) => (
          <Cell key={index} cell={cell} index={index} size={size} />
        ))}
      </div>
      <div class="mt-tiles">
        {tiles.map((tile) => (
          <TileView key={tile.id} tile={tile} size={size} palette={palette} />
        ))}
      </div>
      <div class="mt-effects">
        {effects.map((effect) => (
          <EffectView key={effect.id} effect={effect} size={size} />
        ))}
      </div>
      {props.children}
    </div>
  );
}
