import { SIZE, tileValue } from "@web-games/tide-tiles-core";
import { tileName } from "../a11y/labels";
import { ArtImage } from "../art/ArtImage";
import { Glyph } from "../art/glyphs";
import type { SlotId } from "../art/slots";
import type { TileModel } from "../game/tiles";

export interface TileViewProps {
  readonly tile: TileModel;
  readonly frozen: boolean;
  readonly showNumbers: boolean;
}

/** One tile. Position is two custom properties, so changing them makes the CSS transition slide it. */
export function TileView({ tile, frozen, showNumbers }: TileViewProps) {
  const classes = ["tt-tile"];
  if (tile.fx !== "none") classes.push(`tt-tile--${tile.fx}`);
  if (tile.ghost) classes.push("tt-tile--ghost");
  if (frozen) classes.push("tt-tile--frozen");
  return (
    <div
      class={classes.join(" ")}
      data-tile={tile.id}
      data-tier={tile.tier}
      data-cell={tile.cell}
      title={tileName(tile.tier)}
      aria-hidden="true"
      style={{
        "--c": tile.cell % SIZE,
        "--r": Math.floor(tile.cell / SIZE),
        "--tt-bg": `var(--tt-tile-${tile.tier})`,
        color: `var(--tt-ink-${tile.tier})`,
      }}
    >
      <div class="tt-tile-body">
        <ArtImage slot={`tile-${tile.tier}` as SlotId} fallback={<Glyph tier={tile.tier} />} />
        {showNumbers ? <span class="tt-tile-num">{tileValue(tile.tier)}</span> : null}
      </div>
    </div>
  );
}
