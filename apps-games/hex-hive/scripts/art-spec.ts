/** Output specs for the accepted Hex Hive art. Pure data plus the tile slicer's helpers. */

export const TILE_COUNT = 14;
/** Tile files are 2x display size, with the 2 : 1.732 hexagon aspect of the board cell. */
export const TILE_SIZE = { width: 240, height: 208 } as const;
export const TILE_MAX_BYTES = 40 * 1024;
export const OTHER_MAX_BYTES = 400 * 1024;
export const SHIPPED_QUALITY = 82;
export const MASTER_QUALITY = 90;
/** Alpha at or below this is noise from the generator's background removal and becomes 0. */
export const ALPHA_NOISE = 24;
/** A pixel counts as part of a tile when its alpha is at least this (finds tile bounds). */
export const ALPHA_SOLID = 200;
export const BACKGROUND_COLOUR = "#2B1A06";

export interface SceneSpec {
  /** Slot id: the manifest key and the shipped file name. */
  readonly slot: string;
  readonly width: number;
  readonly height: number;
  readonly transparent: boolean;
  /** Where the converted file goes, relative to apps-games/hex-hive. */
  readonly out: string;
  readonly format: "webp" | "png";
}

/** Scenes converted one source image to one output file (the tile sheets are handled apart). */
export const SCENES: readonly SceneSpec[] = [
  {
    slot: "app-icon",
    width: 1024,
    height: 1024,
    transparent: false,
    out: "resources/icon.png",
    format: "png",
  },
  {
    slot: "app-icon",
    width: 256,
    height: 256,
    transparent: false,
    out: "src/art/files/app-icon.webp",
    format: "webp",
  },
  {
    slot: "icon-foreground",
    width: 1024,
    height: 1024,
    transparent: true,
    out: "resources/icon-foreground.png",
    format: "png",
  },
  {
    slot: "splash",
    width: 2732,
    height: 2732,
    transparent: false,
    out: "resources/splash.png",
    format: "png",
  },
  {
    slot: "splash-dark",
    width: 2732,
    height: 2732,
    transparent: false,
    out: "resources/splash-dark.png",
    format: "png",
  },
  {
    slot: "key-art",
    width: 1600,
    height: 1000,
    transparent: false,
    out: "src/art/files/key-art.webp",
    format: "webp",
  },
  {
    slot: "board-backdrop",
    width: 1290,
    height: 2796,
    transparent: false,
    out: "src/art/files/board-backdrop.webp",
    format: "webp",
  },
  {
    slot: "daily-medallion",
    width: 512,
    height: 512,
    transparent: true,
    out: "src/art/files/daily-medallion.webp",
    format: "webp",
  },
  {
    slot: "feature-graphic",
    width: 1024,
    height: 500,
    transparent: false,
    out: "resources/feature-graphic.png",
    format: "png",
  },
  {
    slot: "feature-graphic",
    width: 1024,
    height: 500,
    transparent: false,
    out: "resources/feature-graphic.webp",
    format: "webp",
  },
];

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Bounding boxes of the separate opaque blobs in an RGBA buffer, in reading order. */
export function findBlobs(rgba: Uint8Array, width: number, height: number, minArea = 2000): Box[] {
  const seen = new Uint8Array(width * height);
  const boxes: Array<Box & { area: number }> = [];
  const solid = (index: number): boolean => (rgba[index * 4 + 3] ?? 0) >= ALPHA_SOLID;
  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] === 1 || !solid(start)) continue;
    const queue = [start];
    seen[start] = 1;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let area = 0;
    for (let head = 0; head < queue.length; head += 1) {
      const at = queue[head] as number;
      const x = at % width;
      const y = Math.floor(at / width);
      area += 1;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        const nx = next % width;
        if (next < 0 || next >= seen.length || Math.abs(nx - x) > 1) continue;
        if (seen[next] === 1 || !solid(next)) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    if (area >= minArea) {
      boxes.push({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1, area });
    }
  }
  const rowHeight = boxes.reduce((sum, box) => sum + box.height, 0) / Math.max(1, boxes.length);
  return boxes
    .map(({ area: _area, ...box }) => box)
    .sort((a, b) => {
      const rowA = Math.round((a.top + a.height / 2) / rowHeight);
      const rowB = Math.round((b.top + b.height / 2) / rowHeight);
      return rowA === rowB ? a.left - b.left : rowA - rowB;
    });
}
