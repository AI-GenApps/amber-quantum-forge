/**
 * Art slots. Generated `.webp` files live in `src/art/files/` named after a slot (G3, produced by
 * `scripts/convert-art.ts`); while a file is missing the code-drawn tile, cell or hero is used, so
 * the game never waits for art. The tiles carry no number: the game draws it over the art.
 */
import "./art.css";

export const TILE_SLOTS = Array.from({ length: 12 }, (_, i) => `tile-${i + 1}`);
export const SLOT_IDS = [
  "key-art",
  ...TILE_SLOTS,
  "tile-key",
  "cell-stone",
  "cell-ice",
  "cell-lock",
] as const;
export type SlotId = (typeof SLOT_IDS)[number];
/** Scenery slots that are not tiles or cells: a calm board backdrop and the daily medallion. */
export const SCENE_SLOT_IDS = ["board-backdrop", "daily-medallion"] as const;
export type SceneSlotId = (typeof SCENE_SLOT_IDS)[number];

const discovered = import.meta.glob<string>("./files/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const bundled = new Map<string, string>(
  Object.entries(discovered).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

/** The URL of a slot's bundled image, or null when the code-drawn fallback applies. */
export const artUrl = (
  id: SlotId | SceneSlotId,
  files: ReadonlyMap<string, string> = bundled,
): string | null => files.get(`${id}.webp`) ?? null;

export const tileSlot = (tier: number): SlotId =>
  tier > 12 ? "tile-key" : (`tile-${tier}` as SlotId);
