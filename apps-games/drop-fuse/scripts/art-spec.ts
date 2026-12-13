/** Art slots of Drop & Fuse: what the designer inbox delivers and what the app ships. */
export type ArtSlotId =
  | "icon"
  | "icon-foreground"
  | "splash"
  | "splash-dark"
  | "key-art"
  | "backdrop"
  | "tile-sheet"
  | "daily-medallion"
  | "feature-graphic";

/** One file written by the converter. */
export interface Output {
  /** Path relative to apps-games/drop-fuse. */
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly format: "webp" | "png";
  /** Byte limit of the file. */
  readonly maxBytes: number;
}

export interface ArtSpec {
  readonly id: ArtSlotId;
  /** Aspect of the delivered master (width / height), checked with a tolerance. */
  readonly aspect: number;
  readonly transparent: boolean;
  readonly outputs: readonly Output[];
}

export const TILE_COUNT = 12;
export const TILE_SIZE = 128;
export const TILE_MAX_BYTES = 40 * 1024;
export const OTHER_MAX_BYTES = 400 * 1024;
/** Corner radius of a tile as a fraction of its width (the app clips tiles at 24%). */
export const TILE_RADIUS = 0.22;
export const BRAND_BACKGROUND = "#1F1236";

const webp = (path: string, width: number, height: number, maxBytes = OTHER_MAX_BYTES): Output => ({
  path,
  width,
  height,
  format: "webp",
  maxBytes,
});
const png = (path: string, width: number, height: number): Output => ({
  path,
  width,
  height,
  format: "png",
  maxBytes: Number.POSITIVE_INFINITY,
});

export const ART_SPECS: readonly ArtSpec[] = [
  {
    id: "icon",
    aspect: 1,
    transparent: false,
    outputs: [png("resources/icon.png", 1024, 1024), webp("src/art/files/icon.webp", 256, 256)],
  },
  {
    id: "icon-foreground",
    aspect: 1,
    transparent: true,
    outputs: [png("resources/icon-foreground.png", 1024, 1024)],
  },
  {
    id: "splash",
    aspect: 1,
    transparent: false,
    outputs: [png("resources/splash.png", 2732, 2732)],
  },
  {
    id: "splash-dark",
    aspect: 1,
    transparent: false,
    outputs: [png("resources/splash-dark.png", 2732, 2732)],
  },
  {
    id: "key-art",
    aspect: 1.6,
    transparent: false,
    outputs: [webp("src/art/files/key-art.webp", 1600, 1000)],
  },
  {
    id: "backdrop",
    aspect: 1290 / 2796,
    transparent: false,
    outputs: [webp("src/art/files/backdrop.webp", 1290, 2796)],
  },
  { id: "tile-sheet", aspect: 1, transparent: true, outputs: [] },
  {
    id: "daily-medallion",
    aspect: 1,
    transparent: true,
    outputs: [webp("src/art/files/daily-medallion.webp", 512, 512)],
  },
  {
    id: "feature-graphic",
    aspect: 1024 / 500,
    transparent: false,
    outputs: [
      webp("resources/store/feature-graphic.webp", 1024, 500),
      png("resources/store/feature-graphic.png", 1024, 500),
    ],
  },
];

export const specOf = (id: string): ArtSpec | undefined => ART_SPECS.find((spec) => spec.id === id);
