import sharp, { type Sharp } from "sharp";

/** An RGBA raster: 4 bytes per pixel, row-major. */
export interface Raster {
  readonly data: Buffer;
  readonly width: number;
  readonly height: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly area: number;
}

/** Pixels at or below this alpha count as background when finding shapes. */
const SOLID = 24;

export async function toRaster(input: Buffer): Promise<Raster> {
  const raw = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: raw.data, width: raw.info.width, height: raw.info.height };
}

export const fromRaster = (raster: Raster): Sharp =>
  sharp(raster.data, { raw: { width: raster.width, height: raster.height, channels: 4 } });

/** Connected components (4-neighbour) of pixels whose alpha is above SOLID, with their boxes. */
export function components(raster: Raster): { labels: Int32Array; boxes: Box[] } {
  const { data, width, height } = raster;
  const labels = new Int32Array(width * height).fill(-1);
  const boxes: Box[] = [];
  const stack: number[] = [];
  for (let start = 0; start < width * height; start += 1) {
    if (labels[start] !== -1 || (data[start * 4 + 3] ?? 0) <= SOLID) continue;
    const id = boxes.length;
    let [minX, minY, maxX, maxY, area] = [width, height, 0, 0, 0] as [
      number,
      number,
      number,
      number,
      number,
    ];
    labels[start] = id;
    stack.push(start);
    while (stack.length > 0) {
      const at = stack.pop() as number;
      const x = at % width;
      const y = (at - x) / width;
      area += 1;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      for (const next of [
        x > 0 ? at - 1 : -1,
        x < width - 1 ? at + 1 : -1,
        at - width,
        at + width,
      ]) {
        if (next < 0 || next >= width * height || labels[next] !== -1) continue;
        if ((data[next * 4 + 3] ?? 0) <= SOLID) continue;
        labels[next] = id;
        stack.push(next);
      }
    }
    boxes.push({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1, area });
  }
  return { labels, boxes };
}

/**
 * Clears every pixel that is not part of one of the kept components (stray specks, faint haze).
 * Pixels of a kept component keep their alpha untouched.
 */
export function keepComponents(
  raster: Raster,
  labels: Int32Array,
  keep: ReadonlySet<number>,
): Raster {
  const data = Buffer.from(raster.data);
  for (let i = 0; i < labels.length; i += 1) {
    if (!keep.has(labels[i] as number)) data.fill(0, i * 4, i * 4 + 4);
  }
  return { ...raster, data };
}

/** Keeps only components at least `fraction` of the biggest one; returns them left to right. */
export function mainShapes(
  raster: Raster,
  fraction = 0.05,
): { cleaned: Raster; boxes: Box[]; removed: number } {
  const { labels, boxes } = components(raster);
  const biggest = Math.max(0, ...boxes.map((box) => box.area));
  const keep = new Set<number>();
  boxes.forEach((box, id) => {
    if (box.area >= biggest * fraction) keep.add(id);
  });
  const kept = boxes.filter((_, id) => keep.has(id)).sort((a, b) => a.left - b.left);
  return {
    cleaned: keepComponents(raster, labels, keep),
    boxes: kept,
    removed: boxes.length - keep.size,
  };
}
