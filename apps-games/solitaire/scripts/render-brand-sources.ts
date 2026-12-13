import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = resolve(import.meta.dirname, "..");
const RESOURCES = join(APP, "resources");
const FOREGROUND_ART = join(APP, "src/art/files/icon-foreground.webp");

/**
 * The accepted icon (art track round 2, `icon-b`) is `resources/icon.png`: an opaque 1024 px
 * square, a tilted parchment card whose folded corner is a brass hearth flame, on deep teal. It is
 * the store and launcher master and is never re-rendered here. The adaptive foreground is the
 * accepted keyed-out mark (`src/art/files/icon-foreground.webp`, already inside the central 66
 * percent), the adaptive background is the icon's own teal, and the splash puts the same mark on the
 * app's table teal. Replacing `icon.png` or the foreground and running `bun run brand:sources`
 * refreshes every other source.
 */
export const ICON_TEAL = "#052F35";
export const ICON_TEAL_RGB = { r: 0x05, g: 0x2f, b: 0x35 } as const;
/** The app's base colour (`capacitor.config.ts` backgroundColor): the splash and launch screens use it. */
export const TABLE_TEAL = "#0F2E35";
export const TABLE_TEAL_RGB = { r: 0x0f, g: 0x2e, b: 0x35 } as const;
export const ICON_SIZE = 1024;
export const SPLASH_SIZE = 2732;
export const FOREGROUND_SAFE = Math.round(ICON_SIZE * 0.66);
export const SPLASH_SAFE = 1200;
/** The mark is drawn smaller than the safe square: splash PNGs ship at ten densities, so size counts. */
export const SPLASH_MARK = 1000;

export const SOURCE_FILES = [
  "icon.png",
  "icon-foreground.png",
  "icon-background.png",
  "splash.png",
  "splash-dark.png",
] as const;

async function splashFrom(mark: Buffer): Promise<Buffer> {
  const resized = await sharp(mark)
    .resize(SPLASH_MARK, SPLASH_MARK, { kernel: "lanczos3" })
    .png()
    .toBuffer();
  // Opaque canvas: palette quantisation keeps the 2732 px images small.
  return sharp({
    create: {
      width: SPLASH_SIZE,
      height: SPLASH_SIZE,
      channels: 3,
      background: TABLE_TEAL_RGB,
    },
  })
    .composite([{ input: resized, gravity: "centre" }])
    .png({ palette: true, quality: 92 })
    .toBuffer();
}

export async function renderBrandSources(
  master: Buffer = readFileSync(join(RESOURCES, "icon.png")),
  foregroundArt: Buffer = readFileSync(FOREGROUND_ART),
): Promise<Record<string, Buffer>> {
  const foreground = await sharp(foregroundArt)
    .resize(ICON_SIZE, ICON_SIZE, { kernel: "lanczos3" })
    .ensureAlpha()
    .png()
    .toBuffer();
  const splash = await splashFrom(foreground);
  return {
    "icon.png": master,
    "icon-foreground.png": foreground,
    "icon-background.png": await sharp({
      create: { width: ICON_SIZE, height: ICON_SIZE, channels: 3, background: ICON_TEAL_RGB },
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
  console.log("path: accepted icon (parchment card, brass hearth flame, deep teal)");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
