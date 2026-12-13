/**
 * Contact sheet of the shipped art for the evidence folder: the 13 tile objects on each palette fill
 * (large and at 48 px) and every other slot as a thumbnail.
 *
 *   bun scripts/contact-sheet.ts
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { BASE_TILES } from "../src/theme/palette";

const APP = resolve(import.meta.dirname, "..");
const FILES = join(APP, "src/art/files");
const OUT = resolve(APP, "../../.agents/resources/2026-12-13/merge-games/element-forge/G3");
const IDS = [
  "pebble",
  "sand",
  "glass",
  "lens",
  "prism",
  "crystal",
  "geode",
  "sapphire",
  "starglass",
  "moonstone",
  "sunstone",
  "forge-heart",
  "catalyst",
] as const;
const CELL = 168;
const PAD = 12;
const BG = "#14110F";

const svgText = (text: string, width: number): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22"><text x="0" y="16" font-family="Helvetica, Arial, sans-serif" font-size="14" fill="#CFC3B8">${text}</text></svg>`,
  );

type Layer = OverlayOptions;

async function tileRow(layers: Layer[], top: number): Promise<number> {
  for (const [index, id] of IDS.entries()) {
    const fill = index < 12 ? (BASE_TILES.fills[index] ?? "#888888") : BASE_TILES.catalyst;
    const left = PAD + index * (CELL + PAD) - Math.floor(index / 7) * 7 * (CELL + PAD);
    const row = Math.floor(index / 7);
    const y = top + row * (CELL + PAD + 24);
    const file = join(FILES, `tile-${id}.webp`);
    const tile = await sharp({
      create: { width: CELL, height: CELL, channels: 4, background: fill },
    })
      .composite([
        {
          input: await sharp(file)
            .resize(Math.round(CELL * 0.84))
            .png()
            .toBuffer(),
          gravity: "centre",
        },
      ])
      .png()
      .toBuffer();
    layers.push({ input: await sharp(tile).png().toBuffer(), left, top: y });
    layers.push({ input: svgText(id, CELL), left, top: y + CELL + 2 });
    // The same tile at 48 px, to prove it reads small.
    const small = await sharp({ create: { width: 48, height: 48, channels: 4, background: fill } })
      .composite([{ input: await sharp(file).resize(40).png().toBuffer(), gravity: "centre" }])
      .png()
      .toBuffer();
    layers.push({ input: small, left: left + CELL - 48, top: y + CELL - 48 });
  }
  return top + 2 * (CELL + PAD + 24);
}

async function main(): Promise<void> {
  const width = 7 * (CELL + PAD) + PAD;
  const layers: Layer[] = [];
  let y = await tileRow(layers, PAD);
  const others: [string, string, number, number][] = [
    ["key-art.webp", "key art 1600x1000", 3, 2],
    ["board-backdrop.webp", "board backdrop 1290x2796", 1, 0],
    ["daily-medallion.webp", "daily medallion 512", 1, 0],
  ];
  let x = PAD;
  const rowTop = y;
  let rowHeight = 0;
  for (const [file, label] of others) {
    const path = join(FILES, file);
    if (!existsSync(path)) continue;
    const meta = await sharp(path).metadata();
    const h = 360;
    const w = Math.round(((meta.width ?? 1) / (meta.height ?? 1)) * h);
    const input = await sharp(path)
      .resize(w, h)
      .flatten({ background: "#2B2624" })
      .png()
      .toBuffer();
    if (x + w + PAD > width) break;
    layers.push({ input, left: x, top: rowTop });
    layers.push({ input: svgText(label, w), left: x, top: rowTop + h + 2 });
    x += w + PAD;
    rowHeight = h + 28;
  }
  y = rowTop + rowHeight + PAD;
  const resources = join(APP, "resources");
  let rx = PAD;
  for (const [file, label] of [
    ["icon.png", "icon 1024"],
    ["icon-foreground.png", "icon foreground"],
    ["splash.png", "splash light 2732"],
    ["splash-dark.png", "splash dark 2732"],
  ] as const) {
    const input = await sharp(join(resources, file))
      .resize(200, 200)
      .flatten({ background: "#7FA88F" })
      .png()
      .toBuffer();
    layers.push({ input, left: rx, top: y });
    layers.push({ input: svgText(label, 200), left: rx, top: y + 202 });
    rx += 212;
  }
  const feature = join(APP, "src/art/store/feature-graphic.webp");
  if (existsSync(feature)) {
    layers.push({
      input: await sharp(feature).resize(400, 195).png().toBuffer(),
      left: rx,
      top: y,
    });
    layers.push({ input: svgText("feature graphic 1024x500", 400), left: rx, top: y + 202 });
  }
  const height = y + 240;
  mkdirSync(OUT, { recursive: true });
  const sheet = await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite(layers)
    .png()
    .toBuffer();
  writeFileSync(join(OUT, "contact-sheet.png"), sheet);
  console.log(`contact sheet ${width}x${height}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
