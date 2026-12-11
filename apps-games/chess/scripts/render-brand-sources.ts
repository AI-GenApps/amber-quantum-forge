import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = resolve(import.meta.dirname, "..");
const RESOURCES = join(APP, "resources");

/**
 * The accepted icon (art track round 2, `icon` slot) is `resources/icon.png`: an opaque 1024 px
 * square, an ivory knight on a jade disc with a saffron ring over an indigo lattice. It is the
 * store and launcher master and is never re-rendered here. This script derives the adaptive
 * foreground (the disc alone on transparency), the adaptive background and the splash from it,
 * so replacing `icon.png` and running `bun run brand:sources` refreshes every other source.
 */
export const INDIGO = "#17153A";
export const INDIGO_RGB = { r: 0x17, g: 0x15, b: 0x3a } as const;
export const ICON_SIZE = 1024;
export const SPLASH_SIZE = 2732;
export const FOREGROUND_SAFE = Math.round(ICON_SIZE * 0.66);
export const SPLASH_SAFE = 1200;
/** The disc is drawn smaller than the safe square: splash PNGs ship at ten densities, so size counts. */
export const SPLASH_DISC = 900;

/** Centre and radius (in master pixels) of the saffron-ringed disc, measured on the accepted icon. */
const DISC = { cx: 505, cy: 492, radius: 358 } as const;

export const SOURCE_FILES = [
  "icon.png",
  "icon-foreground.png",
  "icon-background.png",
  "splash.png",
  "splash-dark.png",
] as const;

const discOnly = async (master: Buffer, box: number): Promise<Buffer> => {
  const { cx, cy, radius } = DISC;
  const size = radius * 2;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${radius}" cy="${radius}" r="${radius}" fill="#fff"/></svg>`,
  );
  const cropped = await sharp(master)
    .extract({ left: cx - radius, top: cy - radius, width: size, height: size })
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  return sharp(cropped).resize(box, box, { kernel: "lanczos3" }).png().toBuffer();
};

const centred = async (
  disc: Buffer,
  canvas: number,
  background: { r: number; g: number; b: number; alpha: number },
): Promise<Buffer> => {
  const composed = sharp({
    create: { width: canvas, height: canvas, channels: 4, background },
  }).composite([{ input: disc, gravity: "centre" }]);
  const flat = background.alpha === 1 ? composed.removeAlpha() : composed;
  // Opaque canvases are the splash: palette quantisation keeps the 2732 px images small.
  return (
    background.alpha === 1 ? flat.png({ palette: true, quality: 92 }) : flat.png()
  ).toBuffer();
};

export async function renderBrandSources(
  master: Buffer = readFileSync(join(RESOURCES, "icon.png")),
): Promise<Record<string, Buffer>> {
  const opaque = { ...INDIGO_RGB, alpha: 1 };
  const splash = await centred(await discOnly(master, SPLASH_DISC), SPLASH_SIZE, opaque);
  return {
    "icon.png": master,
    "icon-foreground.png": await centred(await discOnly(master, FOREGROUND_SAFE), ICON_SIZE, {
      r: 0,
      g: 0,
      b: 0,
      alpha: 0,
    }),
    "icon-background.png": await sharp({
      create: { width: ICON_SIZE, height: ICON_SIZE, channels: 3, background: INDIGO_RGB },
    })
      .png()
      .toBuffer(),
    "splash.png": splash,
    "splash-dark.png": splash,
  };
}

async function main(): Promise<void> {
  const files = await renderBrandSources();
  for (const [name, data] of Object.entries(files)) {
    if (name !== "icon.png") writeFileSync(join(RESOURCES, name), data);
    const meta = await sharp(data).metadata();
    console.log(`${name}: ${meta.width}x${meta.height} ${meta.channels}ch ${data.length} bytes`);
  }
  console.log("path: accepted icon (knight on jade disc, saffron ring, indigo lattice)");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
