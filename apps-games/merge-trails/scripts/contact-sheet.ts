/**
 * Builds the G3 evidence contact sheets from the files the app ships (src/art/files and resources),
 * so a reviewer sees exactly what the build bundles.
 *
 *   bun scripts/contact-sheet.ts
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

const APP = resolve(import.meta.dirname, "..");
const OUT = resolve(APP, "../../.agents/resources/2026-12-13/merge-games/merge-trails/G3");
const FILES = join(APP, "src/art/files");
const CELL = 192;
const GAP = 16;
const SLOTS = [
  ...Array.from({ length: 12 }, (_, i) => `tile-${i + 1}`),
  "tile-key",
  "cell-stone",
  "cell-ice",
  "cell-lock",
];

type Layer = { input: Buffer; left: number; top: number };

async function tileGrid(background: string, name: string): Promise<void> {
  const columns = 4;
  const rows = Math.ceil(SLOTS.length / columns);
  const layers: Layer[] = [];
  for (const [index, slot] of SLOTS.entries()) {
    layers.push({
      input: await sharp(join(FILES, `${slot}.webp`))
        .resize(CELL, CELL)
        .png()
        .toBuffer(),
      left: GAP + (index % columns) * (CELL + GAP),
      top: GAP + Math.floor(index / columns) * (CELL + GAP),
    });
  }
  await sharp({
    create: {
      width: GAP + columns * (CELL + GAP),
      height: GAP + rows * (CELL + GAP),
      channels: 3,
      background,
    },
  })
    .composite(layers)
    .png()
    .toFile(join(OUT, name));
}

async function overview(): Promise<void> {
  const height = 520;
  const items = [
    { path: join(APP, "resources/icon.png"), width: 520 },
    { path: join(APP, "resources/icon-foreground.png"), width: 520, bg: "#12281E" },
    { path: join(APP, "resources/splash.png"), width: 520 },
    { path: join(APP, "resources/splash-dark.png"), width: 520 },
    { path: join(APP, "resources/key-art.webp"), width: 832 },
    { path: join(APP, "resources/feature-graphic.png"), width: 1064 },
    { path: join(APP, "resources/board-backdrop.webp"), width: 240 },
    { path: join(FILES, "daily-medallion.webp"), width: 192, bg: "#12281E" },
  ];
  const layers: Layer[] = [];
  let left = GAP;
  let top = GAP;
  const maxRow = 2400;
  for (const item of items) {
    let image = sharp(item.path).resize(item.width, height, {
      fit: "contain",
      background: "#808080",
    });
    if (item.bg !== undefined) image = image.flatten({ background: item.bg });
    const input = await image.png().toBuffer();
    if (left + item.width > maxRow) {
      left = GAP;
      top += height + GAP;
    }
    layers.push({ input, left, top });
    left += item.width + GAP;
  }
  await sharp({
    create: { width: maxRow + GAP, height: top + height + GAP, channels: 3, background: "#808080" },
  })
    .composite(layers)
    .png()
    .toFile(join(OUT, "contact-sheet-art.png"));
}

mkdirSync(OUT, { recursive: true });
await tileGrid("#12281E", "contact-sheet-tiles-dark.png");
await tileGrid("#E4F4FB", "contact-sheet-tiles-light.png");
await overview();
console.log(`contact sheets written to ${OUT}`);
