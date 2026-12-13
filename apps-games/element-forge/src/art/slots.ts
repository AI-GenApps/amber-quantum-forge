/**
 * Art slots. G5 drops generated tile art into `public/art/tiles/<id>.png` and lists the file here;
 * until a slot has a file the tile is drawn in code (`drawings.tsx`), so the game never shows a hole.
 */
export const TILE_ART_FILES: Readonly<Record<string, string>> = {};

export const CATALYST_ART_ID = "catalyst";

/** The bundled image of a tile slot, or null when the slot still uses the code drawing. */
export const tileArtUrl = (id: string): string | null => TILE_ART_FILES[id] ?? null;

/** Every bundled art url, for preloading at boot. */
export const bundledArtUrls = (): string[] => Object.values(TILE_ART_FILES);
