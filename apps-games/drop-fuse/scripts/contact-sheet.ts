/**
 * Builds a contact sheet of every shipped art file (evidence for the G3 review).
 *
 *   bun scripts/contact-sheet.ts
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp, { type OverlayOptions } from "sharp";

const APP = resolve(import.meta.dirname, "..");
const OUT = resolve(
  APP,
  "../../.agents/resources/2026-12-13/merge-games/drop-fuse/G3/contact-sheet.png",
);
const SHEET_W = 2000;
const PAD = 24;
const BG = "#150A28";

interface Item {
  readonly path: string;
  readonly w: number;
  readonly h: number;
  readonly label: string;
}

const tiles: Item[] = Array.from({ length: 12 }, (_, i) => ({
  path: `src/art/files/tile-${i + 1}.webp`,
  w: 150,
  h: 150,
  label: `tile-${i + 1}`,
}));

const rows: Item[][] = [
  [
    { path: "resources/icon.png", w: 300, h: 300, label: "icon 1024" },
    {
      path: "resources/icon-foreground.png",
      w: 300,
      h: 300,
      label: "icon-foreground 1024 (alpha)",
    },
    { path: "resources/splash.png", w: 300, h: 300, label: "splash 2732" },
    { path: "resources/splash-dark.png", w: 300, h: 300, label: "splash-dark 2732" },
    {
      path: "src/art/files/daily-medallion.webp",
      w: 300,
      h: 300,
      label: "daily-medallion 512 (alpha)",
    },
  ],
  [
    { path: "src/art/files/key-art.webp", w: 720, h: 450, label: "key-art 1600x1000" },
    {
      path: "resources/store/feature-graphic.png",
      w: 920,
      h: 450,
      label: "feature-graphic 1024x500",
    },
    { path: "src/art/files/backdrop.webp", w: 208, h: 450, label: "backdrop 1290x2796" },
  ],
  tiles.slice(0, 6),
  tiles.slice(6),
];

const label = (text: string, width: number): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28"><text x="0" y="20" font-family="Helvetica, Arial, sans-serif" font-size="18" fill="#C4B8E2">${text}</text></svg>`,
  );

async function main(): Promise<void> {
  const layers: OverlayOptions[] = [];
  let y = PAD;
  for (const row of rows) {
    let x = PAD;
    for (const item of row) {
      const img = await sharp(join(APP, item.path))
        .resize(item.w, item.h, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
      // Checker-free: transparent files sit on a mid grey so fringes would show.
      const tile = await sharp({
        create: { width: item.w, height: item.h, channels: 3, background: "#6B6580" },
      })
        .composite([{ input: img }])
        .png()
        .toBuffer();
      layers.push({ input: tile, left: x, top: y + 28 });
      layers.push({ input: label(item.label, item.w), left: x, top: y });
      x += item.w + PAD;
    }
    y += Math.max(...row.map((i) => i.h)) + 28 + PAD;
  }
  mkdirSync(resolve(OUT, ".."), { recursive: true });
  await sharp({ create: { width: SHEET_W, height: y, channels: 3, background: BG } })
    .composite(layers)
    .png()
    .toFile(OUT);
  console.log(`wrote ${OUT}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
