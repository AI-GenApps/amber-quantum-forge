/**
 * Checks the shipped art against the slot specs: sizes, formats, alpha, byte caps.
 *
 *   bun scripts/verify-art.ts
 *
 * Exits 1 on the first violation list; prints one line per file.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { OTHER_MAX_BYTES, SCENES, TILE_COUNT, TILE_MAX_BYTES, TILE_SIZE } from "./art-spec";

const APP = resolve(import.meta.dirname, "..");
const problems: string[] = [];

async function check(
  rel: string,
  width: number,
  height: number,
  transparent: boolean,
  maxBytes: number,
): Promise<void> {
  const data = readFileSync(join(APP, rel));
  const meta = await sharp(data).metadata();
  const raw = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = raw.info.width;
  const alpha = (x: number, y: number): number => raw.data[(y * w + x) * 4 + 3] as number;
  const corners = [
    alpha(0, 0),
    alpha(w - 1, 0),
    alpha(0, raw.info.height - 1),
    alpha(w - 1, raw.info.height - 1),
  ];
  const format = rel.endsWith(".webp") ? "webp" : "png";
  const fail = (why: string): number => problems.push(`${rel}: ${why}`);
  if (meta.format !== format) fail(`format ${meta.format}, expected ${format}`);
  if (meta.width !== width || meta.height !== height)
    fail(`${meta.width}x${meta.height}, expected ${width}x${height}`);
  if (data.length > maxBytes && maxBytes > 0) fail(`${data.length} bytes over cap ${maxBytes}`);
  if (transparent && corners.some((value) => value !== 0))
    fail(`corners not transparent: ${corners}`);
  if (!transparent && corners.some((value) => value !== 255)) fail(`not opaque: ${corners}`);
  console.log(`${rel}  ${meta.width}x${meta.height}  ${data.length} bytes  corners ${corners}`);
}

for (const spec of SCENES) {
  const isShippedWebp = spec.out.startsWith("src/art/files/");
  await check(
    spec.out,
    spec.width,
    spec.height,
    spec.transparent,
    isShippedWebp || spec.out.endsWith(".webp") ? OTHER_MAX_BYTES : 0,
  );
}
await check("resources/icon-background.png", 1024, 1024, false, 0);
for (let tier = 1; tier <= TILE_COUNT; tier += 1) {
  await check(
    `src/art/files/tile-${tier}.webp`,
    TILE_SIZE.width,
    TILE_SIZE.height,
    true,
    TILE_MAX_BYTES,
  );
}

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("\nart verified");
