import sharp from "sharp";
import { TILE_RADIUS, TILE_SIZE } from "./art-spec";

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const BG_DISTANCE = 40;
const GRID_COLS = 4;
const GRID_ROWS = 3;

/** Runs of consecutive indexes whose count is above `minCount`. */
function runs(counts: readonly number[], minCount: number): Array<[number, number]> {
  const found: Array<[number, number]> = [];
  let start = -1;
  counts.forEach((count, index) => {
    if (count > minCount && start < 0) start = index;
    if (count <= minCount && start >= 0) {
      found.push([start, index - 1]);
      start = -1;
    }
  });
  if (start >= 0) found.push([start, counts.length - 1]);
  return found;
}

/** Finds the 4 x 3 tile boxes on a sheet drawn over one flat background colour. */
export async function findTileBoxes(sheet: Buffer): Promise<Box[]> {
  const raw = await sharp(sheet).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = raw.info;
  const px = (x: number, y: number): [number, number, number] => {
    const i = (y * width + x) * 3;
    return [raw.data[i] ?? 0, raw.data[i + 1] ?? 0, raw.data[i + 2] ?? 0];
  };
  const bg = px(4, 4);
  const far = (x: number, y: number): boolean => {
    const [r, g, b] = px(x, y);
    return Math.hypot(r - bg[0], g - bg[1], b - bg[2]) > BG_DISTANCE;
  };
  const colCounts = Array.from({ length: width }, () => 0);
  const rowCounts = Array.from({ length: height }, () => 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (far(x, y)) {
        colCounts[x] = (colCounts[x] ?? 0) + 1;
        rowCounts[y] = (rowCounts[y] ?? 0) + 1;
      }
    }
  }
  const cols = runs(colCounts, height * 0.05);
  const rows = runs(rowCounts, width * 0.05);
  if (cols.length !== GRID_COLS || rows.length !== GRID_ROWS) {
    throw new Error(`tile sheet: found ${cols.length} columns and ${rows.length} rows`);
  }
  return rows.flatMap(([top, bottom]) =>
    cols.map(([left, right]) => ({
      left,
      top,
      width: right - left + 1,
      height: bottom - top + 1,
    })),
  );
}

const roundedMask = (size: number): Buffer => {
  const r = Math.round(size * TILE_RADIUS);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="#fff"/></svg>`,
  );
};

/** Crops one tile (inset a little to drop the antialiased background edge), shrinks it and rounds its corners. */
export async function cutTile(sheet: Buffer, box: Box): Promise<Buffer> {
  const inset = Math.max(2, Math.round(Math.min(box.width, box.height) * 0.012));
  const side = Math.min(box.width, box.height) - inset * 2;
  const left = box.left + Math.round((box.width - side) / 2);
  const top = box.top + Math.round((box.height - side) / 2);
  return sharp(sheet)
    .extract({ left, top, width: side, height: side })
    .resize(TILE_SIZE, TILE_SIZE, { kernel: "lanczos3" })
    .ensureAlpha()
    .composite([{ input: roundedMask(TILE_SIZE), blend: "dest-in" }])
    .webp({ quality: 82, effort: 6, smartSubsample: true, alphaQuality: 90 })
    .toBuffer();
}
