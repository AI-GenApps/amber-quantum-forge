import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KNIGHT } from "@web-games/chess-core";
import sharp from "sharp";
import { PIECE_SHAPES } from "../src/board/pieces/shapes";

const APP = resolve(import.meta.dirname, "..");
const RESOURCES = join(APP, "resources");

/**
 * Colours of the code-drawn fallback icon. The icon and splash keep the original walnut look until
 * generated art replaces them (milestone M6), so they no longer follow the app palette.
 */
const PALETTE = {
  walnut: "#2A1B12",
  ivory: "#F4EBDD",
  ink: "#1B1410",
  felt: "#2F5D4A",
  brass: "#B8893A",
} as const;

export const WALNUT_RGB = { r: 0x2a, g: 0x1b, b: 0x12 } as const;
export const ICON_SIZE = 1024;
export const SPLASH_SIZE = 2732;
export const FOREGROUND_SAFE = Math.round(ICON_SIZE * 0.66);
export const SPLASH_SAFE = 1200;

export const SOURCE_FILES = [
  "icon.png",
  "icon-foreground.png",
  "icon-background.png",
  "splash.png",
  "splash-dark.png",
] as const;

const knightPaths = (): string =>
  (PIECE_SHAPES[KNIGHT]?.body ?? [])
    .map(
      (d) =>
        `<path d="${d}" fill="${PALETTE.ivory}" stroke="${PALETTE.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    )
    .join("");

const badge = (): string => `
  <circle cx="50" cy="50" r="42" fill="${PALETTE.felt}" stroke="${PALETTE.brass}" stroke-width="4"/>
  <g transform="translate(11 8) scale(0.78)">${knightPaths()}</g>`;

const svg = (size: number, withBackground: boolean): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${
      withBackground ? `<rect width="100" height="100" fill="${PALETTE.walnut}"/>` : ""
    }${badge()}</svg>`,
  );

async function fitCentred(
  motif: Buffer,
  box: number,
  canvas: number,
  background: { r: number; g: number; b: number; alpha: number },
): Promise<Buffer> {
  const fitted = await sharp(motif)
    .resize(box, box, { fit: "inside", kernel: "lanczos3" })
    .toBuffer();
  const composed = sharp({
    create: { width: canvas, height: canvas, channels: 4, background },
  }).composite([{ input: fitted, gravity: "centre" }]);
  return (background.alpha === 1 ? composed.removeAlpha() : composed).png().toBuffer();
}

export async function renderBrandSources(): Promise<Record<string, Buffer>> {
  const motif = await sharp(svg(1024, false)).png().toBuffer();
  const opaque = { ...WALNUT_RGB, alpha: 1 };
  const splash = await fitCentred(motif, SPLASH_SAFE, SPLASH_SIZE, opaque);
  return {
    "icon.png": await sharp(svg(ICON_SIZE, true)).removeAlpha().png().toBuffer(),
    "icon-foreground.png": await fitCentred(motif, FOREGROUND_SAFE, ICON_SIZE, {
      r: 0,
      g: 0,
      b: 0,
      alpha: 0,
    }),
    "icon-background.png": await sharp({
      create: { width: ICON_SIZE, height: ICON_SIZE, channels: 3, background: WALNUT_RGB },
    })
      .png()
      .toBuffer(),
    "splash.png": splash,
    "splash-dark.png": splash,
  };
}

async function main(): Promise<void> {
  const files = await renderBrandSources();
  mkdirSync(RESOURCES, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(join(RESOURCES, name), data);
    const meta = await sharp(data).metadata();
    console.log(`${name}: ${meta.width}x${meta.height} ${meta.channels}ch ${data.length} bytes`);
  }
  console.log("path: code-drawn fallback (knight on walnut and emerald badge)");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
