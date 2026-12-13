import { MAX_TIER } from "@web-games/tide-tiles-core";

/**
 * Art slots. Finished artwork is dropped into `art/files/` as `<slot id>.webp` (or .png) and found
 * at build time; a slot without a file keeps its code-drawn fallback, and the app asks the network
 * for nothing either way.
 */
export const TILE_SLOT_IDS = Array.from({ length: MAX_TIER }, (_, i) => `tile-${i + 1}`);

export const SLOT_IDS = ["key-art", "backdrop", "daily-medallion", ...TILE_SLOT_IDS] as const;

export type SlotId = (typeof SLOT_IDS)[number];

const FILES = import.meta.glob<string>("./files/*.{webp,png,jpg}", {
  eager: true,
  query: "?url",
  import: "default",
});

const stem = (path: string): string => (path.split("/").pop() ?? "").replace(/\.[a-z]+$/, "");

export const bundledArt = (files: Readonly<Record<string, string>> = FILES): Map<string, string> =>
  new Map(Object.entries(files).map(([path, url]) => [stem(path), url]));

const BUNDLED = bundledArt();

/** The bundled file for a slot, or null while only the code-drawn fallback exists. */
export const artUrl = (
  slot: string,
  bundled: ReadonlyMap<string, string> = BUNDLED,
): string | null => bundled.get(slot) ?? null;
