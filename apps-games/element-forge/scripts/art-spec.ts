/** Slot specs for the generated art of Element Forge (shared by the converter and the contact sheet). */
export const INBOX =
  "/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/element-forge/accepted";

/** Tile sheets: one transparent row of objects each, left to right. */
export const TILE_SHEETS: Readonly<Record<string, readonly string[]>> = {
  "tiles-a": ["pebble", "sand", "glass", "lens", "prism"],
  "tiles-b": ["crystal", "geode", "sapphire", "starglass", "moonstone"],
  "tiles-c": ["sunstone", "forge-heart", "catalyst"],
};

export const TILE_SIZE = 256;
export const TILE_MAX_BYTES = 40 * 1024;
export const OTHER_MAX_BYTES = 400 * 1024;
/** Empty margin around a tile object inside its square, as a share of the side. */
export const TILE_MARGIN = 0.05;

export interface ShippedSpec {
  readonly slot: string;
  /** Output size, equal to the slot size listed in assets-index.md. */
  readonly width: number;
  readonly height: number;
  readonly transparent: boolean;
  /** Where the WebP goes: the bundled folder (`files`) or `store` (never bundled). */
  readonly file: string;
}

export const SHIPPED: readonly ShippedSpec[] = [
  { slot: "key-art", width: 1600, height: 1000, transparent: false, file: "key-art.webp" },
  {
    slot: "board-backdrop",
    width: 1290,
    height: 2796,
    transparent: false,
    file: "board-backdrop.webp",
  },
  {
    slot: "daily-medallion",
    width: 512,
    height: 512,
    transparent: true,
    file: "daily-medallion.webp",
  },
  {
    slot: "feature-graphic",
    width: 1024,
    height: 500,
    transparent: false,
    file: "feature-graphic.webp",
  },
];

export const ICON_SIZE = 1024;
export const SPLASH_SIZE = 2732;
/** Share of the 1024 frame the generated foreground is scaled to (its tile then spans about 62%). */
export const FOREGROUND_SCALE = 0.91;
export const ICON_BACKGROUND = "#1E1B1A";

export interface ManifestEntry {
  readonly slot: string;
  readonly file: string;
  readonly generator: "codex" | "openart" | "code";
  readonly round: number;
  readonly source: string;
}
