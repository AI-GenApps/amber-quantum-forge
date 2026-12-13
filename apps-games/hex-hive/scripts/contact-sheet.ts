/**
 * Renders one contact sheet of every shipped art file (and the PNG sources) for review.
 *
 *   bun scripts/contact-sheet.ts [--out <png>]
 */
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { BACKGROUND_COLOUR, TILE_COUNT } from "./art-spec";

const APP = resolve(import.meta.dirname, "..");
const DEFAULT_OUT = resolve(
  APP,
  "../../.agents/resources/2026-12-13/merge-games/hex-hive/G3/contact-sheet.png",
);
const WIDTH = 2000;
const PAD = 24;
const BOARD_BG = "#4A2F14";

interface Placed {
  readonly input: Buffer;
  readonly left: number;
  readonly top: number;
}

const scaled = async (file: string, width: number, height: number): Promise<Buffer> =>
  sharp(join(APP, file)).resize(width, height, { fit: "inside" }).png().toBuffer();

async function main(): Promise<void> {
  const flag = process.argv.indexOf("--out");
  const out = resolve(flag >= 0 ? (process.argv[flag + 1] ?? DEFAULT_OUT) : DEFAULT_OUT);
  const placed: Placed[] = [];
  let y = PAD;

  // Row 1: the 14 tiles on a board-coloured strip.
  const tileW = 120;
  const tileH = 104;
  const strip = TILE_COUNT * (tileW + 8) + 8;
  for (let tier = 1; tier <= TILE_COUNT; tier += 1) {
    const input = await sharp(join(APP, `src/art/files/tile-${tier}.webp`))
      .resize(tileW, tileH)
      .png()
      .toBuffer();
    placed.push({ input, left: PAD + 8 + (tier - 1) * (tileW + 8), top: y + 8 });
  }
  const stripBox = await sharp({
    create: { width: strip, height: tileH + 16, channels: 3, background: BOARD_BG },
  })
    .png()
    .toBuffer();
  placed.unshift({ input: stripBox, left: PAD, top: y });
  y += tileH + 16 + PAD;

  // Row 2: key art, feature graphic, medallion, icon, foreground (on brown), small icon.
  const row2: Array<[string, number, number]> = [
    ["src/art/files/key-art.webp", 640, 400],
    ["resources/feature-graphic.png", 640, 312],
    ["src/art/files/daily-medallion.webp", 240, 240],
    ["resources/icon.png", 240, 240],
  ];
  let x = PAD;
  let rowHeight = 0;
  for (const [file, w, h] of row2) {
    const input = await scaled(file, w, h);
    const meta = await sharp(input).metadata();
    placed.push({ input, left: x, top: y });
    x += (meta.width ?? w) + PAD;
    rowHeight = Math.max(rowHeight, meta.height ?? h);
  }
  y += rowHeight + PAD;

  // Row 3: backdrop, splash light and dark, icon foreground on the icon background, icon at 48 px.
  const row3: Array<[string, number, number]> = [
    ["src/art/files/board-backdrop.webp", 220, 476],
    ["resources/splash.png", 440, 440],
    ["resources/splash-dark.png", 440, 440],
    ["resources/icon-foreground.png", 300, 300],
  ];
  x = PAD;
  rowHeight = 0;
  for (const [file, w, h] of row3) {
    let input = await scaled(file, w, h);
    if (file.includes("foreground")) {
      input = await sharp({
        create: { width: 300, height: 300, channels: 3, background: BACKGROUND_COLOUR },
      })
        .composite([{ input }])
        .png()
        .toBuffer();
    }
    const meta = await sharp(input).metadata();
    placed.push({ input, left: x, top: y });
    x += (meta.width ?? w) + PAD;
    rowHeight = Math.max(rowHeight, meta.height ?? h);
  }
  const tiny = await sharp(join(APP, "resources/icon.png")).resize(48, 48).png().toBuffer();
  placed.push({ input: tiny, left: x, top: y });
  y += rowHeight + PAD;

  mkdirSync(dirname(out), { recursive: true });
  await sharp({ create: { width: WIDTH, height: y, channels: 3, background: "#7A5A2E" } })
    .composite(placed)
    .png()
    .toFile(out);
  console.log(`contact sheet ${WIDTH}x${y} -> ${out}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
