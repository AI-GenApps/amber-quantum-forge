/**
 * Art slots. G3/G5 drop generated files into `art/files/`; until a file exists the slot is empty and
 * the component draws the code-drawn fallback, so the game never waits for art.
 */
export const TIER_SLOT_COUNT = 12;

export const SLOT_IDS = [
  "key-art",
  "backdrop",
  "icon",
  "daily-medallion",
  ...Array.from({ length: TIER_SLOT_COUNT }, (_, i) => `tile-${i + 1}`),
] as const;

export type SlotId = (typeof SLOT_IDS)[number] | (string & {});

/**
 * The generated tier tiles (`files/tile-*.webp`) are accepted art but are held back from the bundle:
 * they carry no digit, and `Tile.tsx` would replace the number and ignore the high-contrast and
 * colour-blind palettes. The glob excludes them, so tiles keep their code-drawn face (palette-aware,
 * number visible) until the tile component overlays the number and skips art in those palettes.
 * To ship them, drop the `!./files/tile-*.webp` pattern (and the test that pins it).
 */
export const TILE_ART_SHIPPED = false;

const discovered = import.meta.glob<string>(["./files/*.webp", "!./files/tile-*.webp"], {
  eager: true,
  query: "?url",
  import: "default",
});

const byFile = new Map<string, string>(
  Object.entries(discovered).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

/** URL of the bundled art for a slot, or undefined while the slot still uses its fallback. */
export const slotUrl = (
  id: SlotId,
  files: ReadonlyMap<string, string> = byFile,
): string | undefined => files.get(`${id}.webp`);

export const tileSlot = (tier: number): SlotId => `tile-${tier}`;

export const bundledArtUrls = (): string[] => [...byFile.values()];
