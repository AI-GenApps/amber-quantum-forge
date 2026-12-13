/**
 * Converts the accepted generated art (Codex first, OpenArt fallback) into the files the app ships.
 * Deterministic and idempotent. Only files listed in the inbox manifest are read.
 *
 *   bun scripts/convert-art.ts [--inbox <dir>] [--evidence <dir>]
 *
 * Writes WebP (q82, 2x display size) into src/art/files, icon and splash PNG sources into resources,
 * and WebP masters (q90, source size) plus report.json into the evidence folder.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import sharp, { type OutputInfo, type Sharp } from "sharp";
import {
  ALPHA_NOISE,
  BACKGROUND_COLOUR,
  type Box,
  findBlobs,
  MASTER_QUALITY,
  SCENES,
  SHIPPED_QUALITY,
  TILE_COUNT,
  TILE_SIZE,
} from "./art-spec";

const DEFAULT_INBOX = "/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/hex-hive/accepted";
const APP = resolve(import.meta.dirname, "..");
const DEFAULT_EVIDENCE = resolve(APP, "../../.agents/resources/2026-12-13/merge-games/hex-hive/G3");

interface ManifestEntry {
  slot: string;
  file: string;
  generator: "codex" | "openart";
  round: number;
  source: string;
}

type Raw = { data: Buffer; info: OutputInfo };
const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

/** Zeroes the faint alpha noise the generators leave around transparent art. */
async function cleanAlpha(input: Buffer): Promise<Buffer> {
  const raw: Raw = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < raw.data.length; i += 4) {
    if ((raw.data[i] as number) <= ALPHA_NOISE) raw.data[i] = 0;
  }
  return sharp(raw.data, { raw: raw.info }).png().toBuffer();
}

async function encode(image: Sharp, format: "webp" | "png", quality: number): Promise<Buffer> {
  return format === "webp"
    ? image.webp({ quality, effort: 6, smartSubsample: true, alphaQuality: 90 }).toBuffer()
    : image.png({ compressionLevel: 9 }).toBuffer();
}

function write(
  rel: string,
  data: Buffer,
  root: string,
): { path: string; bytes: number; sha256: string } {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  return { path: rel, bytes: data.length, sha256: sha256(data) };
}

async function describe(data: Buffer) {
  const meta = await sharp(data).metadata();
  const raw: Raw = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = raw.info.width;
  const h = raw.info.height;
  const alpha = (x: number, y: number): number => raw.data[(y * w + x) * 4 + 3] as number;
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    cornerAlpha: [alpha(0, 0), alpha(w - 1, 0), alpha(0, h - 1), alpha(w - 1, h - 1)],
  };
}

async function convertScene(slot: string, source: Buffer) {
  const rows = [];
  for (const spec of SCENES.filter((scene) => scene.slot === slot)) {
    let image = spec.transparent ? sharp(await cleanAlpha(source)) : sharp(source).removeAlpha();
    // The feature graphic is 2.048 : 1; the generator delivers 2 : 1, so trim the height.
    image = image.resize(spec.width, spec.height, {
      fit: "cover",
      position: "centre",
      kernel: "lanczos3",
    });
    const data = await encode(image, spec.format, SHIPPED_QUALITY);
    rows.push({ slot, spec, data });
  }
  return rows;
}

/** Cuts the numbered tiles out of a sheet and returns them keyed by tier. */
async function sliceSheet(sheet: Buffer, tiers: readonly number[]): Promise<Map<number, Buffer>> {
  const clean = await cleanAlpha(sheet);
  const raw: Raw = await sharp(clean).raw().toBuffer({ resolveWithObject: true });
  const boxes: Box[] = findBlobs(raw.data, raw.info.width, raw.info.height);
  if (boxes.length !== tiers.length) {
    throw new Error(`Expected ${tiers.length} tiles in the sheet, found ${boxes.length}`);
  }
  const out = new Map<number, Buffer>();
  for (const [index, box] of boxes.entries()) {
    const cut = await sharp(clean)
      .extract(box)
      .resize(TILE_SIZE.width, TILE_SIZE.height, { fit: "fill", kernel: "lanczos3" })
      .toBuffer();
    out.set(tiers[index] as number, cut);
  }
  return out;
}

async function main(): Promise<void> {
  const inboxFlag = process.argv.indexOf("--inbox");
  const evidenceFlag = process.argv.indexOf("--evidence");
  const inbox = resolve(
    inboxFlag >= 0 ? (process.argv[inboxFlag + 1] ?? DEFAULT_INBOX) : DEFAULT_INBOX,
  );
  const evidence = resolve(
    evidenceFlag >= 0 ? (process.argv[evidenceFlag + 1] ?? DEFAULT_EVIDENCE) : DEFAULT_EVIDENCE,
  );
  const manifestPath = join(inbox, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`No manifest at ${manifestPath}`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as ManifestEntry[];
  mkdirSync(evidence, { recursive: true });
  copyFileSync(manifestPath, join(evidence, "accepted-manifest.json"));
  const source = (slot: string): { entry: ManifestEntry; data: Buffer } => {
    const entry = manifest.find((item) => item.slot === slot);
    if (entry === undefined) throw new Error(`Slot ${slot} is not in the manifest`);
    return { entry, data: readFileSync(join(inbox, entry.file)) };
  };

  const report: Array<Record<string, unknown>> = [];
  const record = async (
    slot: string,
    entry: ManifestEntry,
    rel: string,
    data: Buffer,
    master: Buffer,
  ) => {
    const info = await describe(data);
    const masterInfo = write(`masters/${slot}.webp`, master, evidence);
    report.push({
      slot,
      generator: entry.generator,
      round: entry.round,
      ...write(rel, data, APP),
      ...info,
      master: masterInfo,
    });
  };

  const masterOf = async (data: Buffer, transparent: boolean): Promise<Buffer> =>
    sharp(transparent ? await cleanAlpha(data) : data)
      .webp({ quality: MASTER_QUALITY, effort: 6, smartSubsample: true })
      .toBuffer();

  for (const slot of new Set(SCENES.map((scene) => scene.slot))) {
    const { entry, data } = source(slot);
    const transparent = SCENES.some((scene) => scene.slot === slot && scene.transparent);
    const master = await masterOf(data, transparent);
    for (const row of await convertScene(slot, data)) {
      await record(slot, entry, row.spec.out, row.data, master);
    }
  }

  // Solid adaptive-icon background: plain colour, made in code (not generated art).
  const background = await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: BACKGROUND_COLOUR },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();
  report.push({
    slot: "icon-background",
    generator: "code (solid colour, not generated art)",
    ...write("resources/icon-background.png", background, APP),
    width: 1024,
    height: 1024,
    cornerAlpha: [255, 255, 255, 255],
  });

  const main = source("tile-sheet");
  const special = source("tile-sheet-special");
  const tiers = Array.from({ length: TILE_COUNT }, (_, index) => index + 1);
  const cutTiles = await sliceSheet(main.data, tiers);
  // Tiers 10 (Queen) and 14 (Golden hive) come from the round 2 sheet: the round 1 versions read as tiers 3 and 1.
  for (const [tier, data] of await sliceSheet(special.data, [10, 14])) cutTiles.set(tier, data);
  for (const tier of tiers) {
    const data = cutTiles.get(tier);
    if (data === undefined) throw new Error(`Tile ${tier} missing`);
    const entry = tier === 10 || tier === 14 ? special.entry : main.entry;
    const webp = await encode(sharp(data), "webp", SHIPPED_QUALITY);
    await record(
      `tile-${tier}`,
      entry,
      `src/art/files/tile-${tier}.webp`,
      webp,
      await masterOf(data, true),
    );
  }

  writeFileSync(
    join(evidence, "report.json"),
    `${JSON.stringify({ shippedQuality: SHIPPED_QUALITY, masterQuality: MASTER_QUALITY, files: report }, null, 2)}\n`,
  );
  console.table(
    report.map((row) => ({
      slot: row.slot,
      path: row.path,
      bytes: row.bytes,
      size: `${row.width}x${row.height}`,
    })),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
