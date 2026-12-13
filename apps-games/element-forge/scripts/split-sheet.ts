import sharp from "sharp";

export interface Piece {
  /** RGBA pixels of the piece, cropped to its bounding box, stray specks removed. */
  readonly data: Buffer;
  readonly width: number;
  readonly height: number;
  readonly area: number;
}

const ALPHA_MIN = 24;

/** Pixels eroded or grown per step by `OPEN_STEPS` (a morphological opening removes bridges and specks thinner than twice this). */
const OPEN_STEPS = 5;

/** Connected components (4-neighbour) of the non-zero mask pixels. */
function label(mask: Uint8Array, width: number, height: number) {
  const ids = new Int32Array(width * height).fill(-1);
  const comps: { area: number; minX: number; maxX: number; minY: number; maxY: number }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < ids.length; start += 1) {
    if (ids[start] !== -1 || (mask[start] ?? 0) === 0) continue;
    const id = comps.length;
    const comp = { area: 0, minX: width, maxX: 0, minY: height, maxY: 0 };
    ids[start] = id;
    stack.push(start);
    while (stack.length > 0) {
      const at = stack.pop() as number;
      const x = at % width;
      const y = (at - x) / width;
      comp.area += 1;
      comp.minX = Math.min(comp.minX, x);
      comp.maxX = Math.max(comp.maxX, x);
      comp.minY = Math.min(comp.minY, y);
      comp.maxY = Math.max(comp.maxY, y);
      const next = [
        x > 0 ? at - 1 : -1,
        x < width - 1 ? at + 1 : -1,
        y > 0 ? at - width : -1,
        y < height - 1 ? at + width : -1,
      ];
      for (const n of next) {
        if (n >= 0 && ids[n] === -1 && (mask[n] ?? 0) !== 0) {
          ids[n] = id;
          stack.push(n);
        }
      }
    }
    comps.push(comp);
  }
  return { ids, comps };
}

function erode(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x;
      if (mask[at] && mask[at - 1] && mask[at + 1] && mask[at - width] && mask[at + width])
        out[at] = 1;
    }
  }
  return out;
}

/** Component ids of the opened mask: the core of each shape grown back by the erosion distance, inside the mask. */
function openedLabels(mask: Uint8Array, width: number, height: number) {
  let core: Uint8Array = mask;
  for (let i = 0; i < OPEN_STEPS; i += 1) core = erode(core, width, height);
  const { ids, comps } = label(core, width, height);
  const grown = Int32Array.from(ids);
  let frontier: number[] = [];
  for (let i = 0; i < grown.length; i += 1) if ((grown[i] ?? -1) >= 0) frontier.push(i);
  for (let step = 0; step < OPEN_STEPS; step += 1) {
    const next: number[] = [];
    for (const at of frontier) {
      const x = at % width;
      const id = grown[at] as number;
      const around = [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width];
      for (const n of around) {
        if (n >= 0 && n < grown.length && mask[n] && grown[n] === -1) {
          grown[n] = id;
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return { ids: grown, comps };
}

/**
 * Splits a transparent sprite sheet into `count` pieces, left to right. The `count` largest
 * connected shapes are the pieces; every smaller shape (sparks, specks, facet flecks) is erased.
 */
export async function splitSheet(png: Buffer, count: number): Promise<Piece[]> {
  const raw = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = raw.info;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i += 1) mask[i] = (raw.data[i * 4 + 3] ?? 0) > ALPHA_MIN ? 1 : 0;
  const { ids, comps: coreComps } = openedLabels(mask, width, height);
  const picked = coreComps
    .map((comp, id) => ({ id, area: comp.area }))
    .sort((a, b) => b.area - a.area)
    .slice(0, count);
  if (picked.length !== count)
    throw new Error(`sheet has ${picked.length} shapes, expected ${count}`);
  const boxes = picked.map((p) => ({ ...p, minX: width, maxX: 0, minY: height, maxY: 0 }));
  for (let at = 0; at < ids.length; at += 1) {
    const box = boxes.find((b) => b.id === ids[at]);
    if (box === undefined) continue;
    const x = at % width;
    const y = (at - x) / width;
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  }
  boxes.sort((a, b) => a.minX + a.maxX - (b.minX + b.maxX));
  return boxes.map((comp) => {
    const w = comp.maxX - comp.minX + 1;
    const h = comp.maxY - comp.minY + 1;
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const src = (comp.minY + y) * width + comp.minX + x;
        if (ids[src] !== comp.id) continue;
        const o = (y * w + x) * 4;
        out[o] = raw.data[src * 4] ?? 0;
        out[o + 1] = raw.data[src * 4 + 1] ?? 0;
        out[o + 2] = raw.data[src * 4 + 2] ?? 0;
        out[o + 3] = raw.data[src * 4 + 3] ?? 0;
      }
    }
    return { data: out, width: w, height: h, area: comp.area };
  });
}
