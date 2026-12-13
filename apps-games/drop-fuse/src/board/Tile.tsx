import { tileLabel } from "../a11y/labels";
import { ArtImage } from "../art/ArtImage";
import { tileSlot } from "../art/slots";
import { glyphPath } from "./tiers";
import type { TileView } from "./timeline";

export interface TileProps {
  readonly tile: TileView;
  /** Hide the number (the how-to ladder shows its own label). */
  readonly bare?: boolean;
}

/** The starburst and number of a tier, or its bundled art when a slot file exists. */
export function TileFace({ tier }: { readonly tier: number }) {
  return (
    <ArtImage slot={tileSlot(tier)} class="df-tile-art">
      <svg class="df-tile-glyph" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d={glyphPath(tier)} />
        {tier >= 11 ? <circle cx="50" cy="50" r="30" /> : null}
      </svg>
      <span class="df-tile-num" aria-hidden="true">
        {tier}
      </span>
    </ArtImage>
  );
}

export function Tile({ tile }: TileProps) {
  const style = {
    "--c": tile.col,
    "--r": tile.row,
    "--bg": `var(--df-t${tile.tier})`,
    "--fg": `var(--df-l${tile.tier})`,
    "--fall": Math.max(1, 7 - tile.row),
  };
  return (
    <li
      class="df-tile"
      data-mode={tile.mode}
      data-tier={tile.tier}
      data-col={tile.col}
      data-row={tile.row}
      aria-label={tileLabel(tile.tier, tile.col, tile.row)}
      style={style}
    >
      <div class="df-tile-body">
        <TileFace tier={tile.tier} />
      </div>
    </li>
  );
}
