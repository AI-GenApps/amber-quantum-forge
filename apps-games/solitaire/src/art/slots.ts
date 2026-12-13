/** Generated art slots. A missing file simply has no entry, and the caller draws the fallback. */
const files = import.meta.glob("./files/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export const ART_SLOTS = [
  "back-brass-lattice",
  "back-moth-wing",
  "back-tidepool",
  "back-quilt",
  "back-constellation",
  "table-lamplit-teal",
  "table-plum-velvet",
  "table-slate-linen",
  "table-walnut-dusk",
  "table-paper-day",
  "key-art",
  "tile-klondike",
  "tile-spider",
  "tile-freecell",
  "daily-medallion",
] as const;
export type ArtSlot = (typeof ART_SLOTS)[number];

let overrides: Readonly<Record<string, string | null>> = {};

/** Tests replace the file map to prove the fallbacks. */
export const setArtOverrides = (next: Readonly<Record<string, string | null>>): void => {
  overrides = next;
};

export const artUrl = (slot: string): string | undefined => {
  if (slot in overrides) return overrides[slot] ?? undefined;
  return files[`./files/${slot}.webp`];
};

export const backSlot = (design: string): string => `back-${design}`;
export const tableSlot = (theme: string): string => `table-${theme}`;
export const hasArt = (slot: string): boolean => artUrl(slot) !== undefined;
