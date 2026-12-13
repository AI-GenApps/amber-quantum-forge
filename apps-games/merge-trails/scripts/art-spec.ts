/** Where each accepted slot goes, at what size, and how many bytes the shipped file may take. */
export interface OutputSpec {
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly format: "png" | "webp";
  readonly quality?: number;
  readonly maxBytes: number;
  /** Where the crop is anchored when the source ratio differs (sharp `position`). */
  readonly position?: string;
  /** For a crop that must keep only the middle of a wider image: cut to this ratio first. */
  readonly cropSquareFirst?: boolean;
}

export interface SlotSpec {
  readonly slot: string;
  readonly transparent: boolean;
  readonly outputs: readonly OutputSpec[];
}

const KB = 1024;
export const SHIPPED_QUALITY = 82;
/** Tile and obstacle images ship at 2x of the largest on-screen cell (about 128 css px). */
export const TILE_SHIPPED = 256;
export const TILE_MAX_BYTES = 40 * KB;

const png = (path: string, size: number, maxKb = 2048): OutputSpec => ({
  path,
  width: size,
  height: size,
  format: "png",
  maxBytes: maxKb * KB,
});

export const SLOT_SPECS: readonly SlotSpec[] = [
  { slot: "app-icon", transparent: false, outputs: [png("resources/icon.png", 1024)] },
  {
    slot: "icon-foreground",
    transparent: true,
    outputs: [png("resources/icon-foreground.png", 1024)],
  },
  { slot: "splash", transparent: false, outputs: [png("resources/splash.png", 2732, 8192)] },
  {
    slot: "splash-dark",
    transparent: false,
    outputs: [png("resources/splash-dark.png", 2732, 8192)],
  },
  {
    slot: "key-art",
    transparent: false,
    outputs: [
      // The home screen shows the hero in a square, so the in-app file is the centre square.
      {
        path: "src/art/files/key-art.webp",
        width: 360,
        height: 360,
        format: "webp",
        quality: SHIPPED_QUALITY,
        maxBytes: 400 * KB,
        cropSquareFirst: true,
      },
      {
        path: "resources/key-art.webp",
        width: 1600,
        height: 1000,
        format: "webp",
        quality: 90,
        maxBytes: 400 * KB,
      },
    ],
  },
  {
    slot: "board-backdrop",
    transparent: false,
    outputs: [
      {
        path: "src/art/files/board-backdrop.webp",
        width: 780,
        height: 1690,
        format: "webp",
        // Smooth dark gradients band at the usual quality, so the backdrop gets more bits.
        quality: 94,
        maxBytes: 400 * KB,
      },
      {
        path: "resources/board-backdrop.webp",
        width: 1290,
        height: 2796,
        format: "webp",
        quality: 94,
        maxBytes: 400 * KB,
      },
    ],
  },
  {
    slot: "daily-medallion",
    transparent: true,
    outputs: [
      {
        path: "src/art/files/daily-medallion.webp",
        width: 192,
        height: 192,
        format: "webp",
        quality: SHIPPED_QUALITY,
        maxBytes: 400 * KB,
      },
      png("resources/daily-medallion.png", 512, 400),
    ],
  },
  {
    slot: "feature-graphic",
    transparent: false,
    outputs: [
      {
        path: "resources/feature-graphic.png",
        width: 1024,
        height: 500,
        format: "png",
        maxBytes: 2048 * KB,
      },
    ],
  },
];

/** Slot ids carried by each accepted tile sheet, left to right (see src/art/slots.ts). */
export const TILE_SHEETS: Readonly<Record<string, readonly string[]>> = {
  "tiles-a": ["tile-1", "tile-2", "tile-3", "tile-4"],
  "tiles-b": ["tile-5", "tile-6", "tile-7", "tile-8"],
  "tiles-c": ["tile-9", "tile-10", "tile-11", "tile-12"],
  "tiles-d": ["tile-key", "cell-stone", "cell-ice", "cell-lock"],
};
