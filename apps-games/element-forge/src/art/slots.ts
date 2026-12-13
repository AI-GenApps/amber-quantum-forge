/**
 * Art slots. The generated art (Codex image generation, G3) is bundled from `src/art/files/`:
 * `tile-<id>.webp` for the 12 materials and the catalyst, plus the scene slots below. A slot without a file
 * (or whose file fails to load) falls back to the code drawing (`drawings.tsx`) or to the plain CSS surface of
 * its screen, so the game never shows a hole.
 */
const discovered = import.meta.glob<string>("./files/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const urlByFile = new Map<string, string>(
  Object.entries(discovered).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

const TILE_PREFIX = "tile-";
const TILE_SUFFIX = ".webp";

/** Bundled tile images by element id (`pebble` ... `forge-heart`, `catalyst`). */
export const TILE_ART_FILES: Readonly<Record<string, string>> = Object.fromEntries(
  [...urlByFile]
    .filter(([file]) => file.startsWith(TILE_PREFIX) && file.endsWith(TILE_SUFFIX))
    .map(([file, url]) => [file.slice(TILE_PREFIX.length, -TILE_SUFFIX.length), url]),
);

export const CATALYST_ART_ID = "catalyst";

/** The bundled image of a tile slot, or null when the slot still uses the code drawing. */
export const tileArtUrl = (id: string): string | null => TILE_ART_FILES[id] ?? null;

/** Scene slots (not tiles): display size in css pixels (0 = fills its container) and the file that fills them. */
export const SCENE_SLOTS = {
  "key-art": { file: "key-art.webp", width: 0, height: 0 },
  "board-backdrop": { file: "board-backdrop.webp", width: 0, height: 0 },
  "daily-medallion": { file: "daily-medallion.webp", width: 120, height: 120 },
} as const;

export type SceneSlotId = keyof typeof SCENE_SLOTS;

/** The bundled image of a scene slot, or null (the screen keeps its plain surface). */
export const sceneArtUrl = (
  id: SceneSlotId,
  files: ReadonlyMap<string, string> = urlByFile,
): string | null => files.get(SCENE_SLOTS[id].file) ?? null;

/** Every bundled art url, for preloading at boot. */
export const bundledArtUrls = (): string[] => [...urlByFile.values()];
