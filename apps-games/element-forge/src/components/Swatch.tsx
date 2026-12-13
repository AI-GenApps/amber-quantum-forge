import { TileArt } from "../art/TileArt";

export interface SwatchProps {
  /** Tier 0..11, or -1 for the catalyst. */
  readonly tier: number;
  readonly locked?: boolean;
}

/** A small tile picture on the tile colour: used by the book, the guide and the result sheet. */
export function Swatch({ tier, locked = false }: SwatchProps) {
  const key = tier < 0 ? "catalyst" : String(tier);
  return (
    <span
      class="ef-swatch"
      data-locked={locked ? "true" : "false"}
      style={{ "--fill": `var(--ef-tile-${key})` }}
    >
      <TileArt tier={tier} />
    </span>
  );
}
