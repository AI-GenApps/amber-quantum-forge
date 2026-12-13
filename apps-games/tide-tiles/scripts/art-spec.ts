/** Where each accepted slot goes, at what size, and how many bytes the shipped file may take. */
export interface SlotSpec {
  readonly slot: string;
  readonly transparent: boolean;
  /** Source image size is checked loosely; the output is always exactly this size. */
  readonly outputs: ReadonlyArray<{
    readonly path: string;
    readonly width: number;
    readonly height: number;
    readonly format: "png" | "webp";
    readonly quality?: number;
    readonly maxBytes: number;
  }>;
}

const KB = 1024;

export const SHIPPED_QUALITY = 82;
export const TILE_SHIPPED = 192;
export const TILE_MAX_BYTES = 40 * KB;

export const SLOT_SPECS: readonly SlotSpec[] = [
  {
    slot: "app-icon",
    transparent: false,
    outputs: [
      { path: "resources/icon.png", width: 1024, height: 1024, format: "png", maxBytes: 2048 * KB },
    ],
  },
  {
    slot: "icon-foreground",
    transparent: true,
    outputs: [
      {
        path: "resources/icon-foreground.png",
        width: 1024,
        height: 1024,
        format: "png",
        maxBytes: 2048 * KB,
      },
    ],
  },
  {
    slot: "splash",
    transparent: false,
    outputs: [
      {
        path: "resources/splash.png",
        width: 2732,
        height: 2732,
        format: "png",
        maxBytes: 8192 * KB,
      },
    ],
  },
  {
    slot: "splash-dark",
    transparent: false,
    outputs: [
      {
        path: "resources/splash-dark.png",
        width: 2732,
        height: 2732,
        format: "png",
        maxBytes: 8192 * KB,
      },
    ],
  },
  {
    slot: "key-art",
    transparent: false,
    outputs: [
      {
        path: "src/art/files/key-art.webp",
        width: 640,
        height: 400,
        format: "webp",
        quality: SHIPPED_QUALITY,
        maxBytes: 400 * KB,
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
        path: "src/art/files/backdrop.webp",
        width: 860,
        height: 1864,
        format: "webp",
        quality: SHIPPED_QUALITY,
        maxBytes: 400 * KB,
      },
      {
        path: "resources/board-backdrop.webp",
        width: 1290,
        height: 2796,
        format: "webp",
        quality: 88,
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
        width: 168,
        height: 168,
        format: "webp",
        quality: SHIPPED_QUALITY,
        maxBytes: 400 * KB,
      },
      {
        path: "resources/daily-medallion.png",
        width: 512,
        height: 512,
        format: "png",
        maxBytes: 400 * KB,
      },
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

/** Tier numbers carried by each accepted tile sheet, left to right. */
export const TILE_SHEETS: Readonly<Record<string, readonly number[]>> = {
  "tiles-a": [1, 2, 3, 4, 5],
  "tiles-b": [6, 7, 8, 9, 10],
  "tiles-c": [11, 12, 13, 14, 15],
};
