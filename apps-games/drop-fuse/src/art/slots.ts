/**
 * Art slots. G5 drops generated files into `art/files/`; until a file exists the slot is empty and
 * the component draws the code-drawn fallback, so the game never waits for art.
 */
export const TIER_SLOT_COUNT = 12;

export const SLOT_IDS = [
  "key-art",
  "backdrop",
  "icon",
  ...Array.from({ length: TIER_SLOT_COUNT }, (_, i) => `tile-${i + 1}`),
] as const;

export type SlotId = (typeof SLOT_IDS)[number] | (string & {});

const discovered = import.meta.glob<string>("./files/*.webp", {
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
