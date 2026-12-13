import sharp from "sharp";
import { BRAND_BACKGROUND } from "./art-spec";

const BG_DISTANCE = 40;

/** Bounding circle of everything that differs from the flat corner colour. */
async function discOf(source: Buffer): Promise<{ cx: number; cy: number; r: number }> {
  const raw = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = raw.info;
  const at = (x: number, y: number): [number, number, number] => {
    const i = (y * width + x) * 3;
    return [raw.data[i] ?? 0, raw.data[i + 1] ?? 0, raw.data[i + 2] ?? 0];
  };
  const bg = at(3, 3);
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = at(x, y);
      if (Math.hypot(r - bg[0], g - bg[1], b - bg[2]) > BG_DISTANCE) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    r: Math.min(maxX - minX, maxY - minY) / 2,
  };
}

/**
 * A round piece generated on a flat background becomes a transparent disc: the circle is cut just
 * inside the detected edge (2 px) so no background colour survives on the rim.
 */
export async function discToTransparent(source: Buffer): Promise<Buffer> {
  const { cx, cy, r } = await discOf(source);
  const meta = await sharp(source).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="#fff"/></svg>`,
  );
  const side = Math.floor((r - 2) * 2);
  const cut = await sharp(source)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  return sharp(cut)
    .extract({
      left: Math.round(cx - side / 2),
      top: Math.round(cy - side / 2),
      width: side,
      height: side,
    })
    .png()
    .toBuffer();
}

/** Scales a transparent foreground so its longest side is `fraction` of the canvas (adaptive icon safe zone). */
export async function fitInSafeZone(
  source: Buffer,
  size: number,
  fraction: number,
): Promise<Buffer> {
  const trimmed = await sharp(source).trim({ threshold: 8 }).png().toBuffer();
  const inner = Math.round(size * fraction);
  const fitted = await sharp(trimmed)
    .resize(inner, inner, { fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: fitted, gravity: "centre" }])
    .png()
    .toBuffer();
}

/** The flat adaptive-icon background layer (code-drawn colour, not generated art). */
export const flatBackground = (size: number): Promise<Buffer> =>
  sharp({ create: { width: size, height: size, channels: 3, background: BRAND_BACKGROUND } })
    .png()
    .toBuffer();
