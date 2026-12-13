/**
 * Converts the accepted generated art into the shipped files. Deterministic and idempotent.
 *
 *   bun scripts/convert-art.ts [--inbox <dir>]
 *
 * Reads `<inbox>/manifest.json` (default: the accepted folder of the art inbox, outside the repo) and writes
 *   - `src/art/files/tile-<id>.webp`   13 transparent tile objects, 256 px, WebP q82, at most 40 KB each
 *   - `src/art/files/<slot>.webp`      key art, board backdrop, daily medallion (WebP q82, at most 400 KB)
 *   - `src/art/store/feature-graphic.webp` and `resources/store/feature-graphic.jpg` (store upload, never bundled)
 *   - `resources/icon.png`, `icon-foreground.png`, `icon-background.png`, `splash.png`, `splash-dark.png`
 *     (Capacitor asset sources: icon 1024, splash 2732)
 * and the evidence report (sha256 of every source and output, sizes, generator, round).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp, { type Sharp } from "sharp";
import {
  FOREGROUND_SCALE,
  ICON_BACKGROUND,
  ICON_SIZE,
  INBOX,
  type ManifestEntry,
  OTHER_MAX_BYTES,
  SHIPPED,
  SPLASH_SIZE,
  TILE_MARGIN,
  TILE_MAX_BYTES,
  TILE_SHEETS,
  TILE_SIZE,
} from "./art-spec";
import { splitSheet } from "./split-sheet";

const APP = resolve(import.meta.dirname, "..");
const FILES = join(APP, "src/art/files");
const STORE = join(APP, "src/art/store");
const RESOURCES = join(APP, "resources");
const EVIDENCE = resolve(APP, "../../.agents/resources/2026-12-13/merge-games/element-forge/G3");
const QUALITY = 82;

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");
const hasAlpha = async (data: Buffer): Promise<boolean> => {
  const { channels } = await sharp(data).stats();
  return channels.length === 4 && (channels[3]?.min ?? 255) < 255;
};

interface Row {
  slot: string;
  output: string;
  bytes: number;
  width: number;
  height: number;
  transparent: boolean;
  generator: string;
  round: number;
  sourceSha256: string;
  outputSha256: string;
  maxBytes: number;
}

const rows: Row[] = [];

async function record(
  entry: ManifestEntry,
  slot: string,
  output: string,
  data: Buffer,
  maxBytes: number,
  sourceSha: string,
): Promise<void> {
  const meta = await sharp(data).metadata();
  rows.push({
    slot,
    output: output.slice(APP.length + 1),
    bytes: data.length,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    transparent: await hasAlpha(data),
    generator: entry.generator,
    round: entry.round,
    sourceSha256: sourceSha,
    outputSha256: sha256(data),
    maxBytes,
  });
  if (maxBytes > 0 && data.length > maxBytes)
    throw new Error(`${output}: ${data.length} > ${maxBytes}`);
  writeFileSync(output, data);
}

async function webp(input: Sharp, transparent: boolean): Promise<Buffer> {
  return input
    .webp({
      quality: QUALITY,
      alphaQuality: transparent ? 90 : 100,
      effort: 6,
      smartSubsample: true,
    })
    .toBuffer();
}

async function tiles(entry: ManifestEntry, source: Buffer): Promise<void> {
  const ids = TILE_SHEETS[entry.slot] ?? [];
  const pieces = await splitSheet(source, ids.length);
  const inner = Math.round(TILE_SIZE * (1 - 2 * TILE_MARGIN));
  for (const [index, piece] of pieces.entries()) {
    const id = ids[index] as string;
    const object = await sharp(piece.data, {
      raw: { width: piece.width, height: piece.height, channels: 4 },
    })
      .resize(inner, inner, { fit: "inside", kernel: "lanczos3" })
      .png()
      .toBuffer();
    const canvas = sharp({
      create: {
        width: TILE_SIZE,
        height: TILE_SIZE,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    }).composite([{ input: object, gravity: "centre" }]);
    const data = await webp(canvas, true);
    await record(
      entry,
      `tile-${id}`,
      join(FILES, `tile-${id}.webp`),
      data,
      TILE_MAX_BYTES,
      sha256(source),
    );
  }
}

async function main(): Promise<void> {
  const flag = process.argv.indexOf("--inbox");
  const inbox = resolve(flag >= 0 ? (process.argv[flag + 1] ?? INBOX) : INBOX);
  const manifestPath = join(inbox, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`No manifest at ${manifestPath}`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as ManifestEntry[];
  for (const dir of [FILES, STORE, RESOURCES, join(RESOURCES, "store"), EVIDENCE])
    mkdirSync(dir, { recursive: true });
  const bySlot = new Map(manifest.map((entry) => [entry.slot, entry]));
  const need = (slot: string): { entry: ManifestEntry; source: Buffer } => {
    const entry = bySlot.get(slot);
    if (entry === undefined) throw new Error(`manifest has no ${slot}`);
    return { entry, source: readFileSync(join(inbox, entry.file)) };
  };

  for (const sheet of Object.keys(TILE_SHEETS)) {
    const { entry, source } = need(sheet);
    await tiles(entry, source);
  }

  for (const spec of SHIPPED) {
    const { entry, source } = need(spec.slot);
    const base = spec.transparent ? sharp(source).ensureAlpha() : sharp(source).removeAlpha();
    const resized = spec.transparent
      ? base.resize(spec.width, spec.height, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
          kernel: "lanczos3",
        })
      : base.resize(spec.width, spec.height, {
          fit: "cover",
          position: "centre",
          kernel: "lanczos3",
        });
    const data = await webp(resized, spec.transparent);
    const dir = spec.slot === "feature-graphic" ? STORE : FILES;
    await record(entry, spec.slot, join(dir, spec.file), data, OTHER_MAX_BYTES, sha256(source));
    if (spec.slot === "feature-graphic") {
      const jpg = await sharp(source)
        .removeAlpha()
        .resize(spec.width, spec.height, { fit: "cover", kernel: "lanczos3" })
        .jpeg({ quality: 92, mozjpeg: true })
        .toBuffer();
      await record(
        entry,
        "feature-graphic-store",
        join(RESOURCES, "store/feature-graphic.jpg"),
        jpg,
        OTHER_MAX_BYTES,
        sha256(source),
      );
    }
  }

  const icon = need("app-icon");
  const iconPng = await sharp(icon.source)
    .removeAlpha()
    .resize(ICON_SIZE, ICON_SIZE, { kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await record(
    icon.entry,
    "app-icon",
    join(RESOURCES, "icon.png"),
    iconPng,
    0,
    sha256(icon.source),
  );

  const fg = need("icon-foreground");
  // The generated tile spans about 68% of the frame; shrink it so it sits inside the 66% adaptive-icon safe zone.
  const fgInner = Math.round(ICON_SIZE * FOREGROUND_SCALE);
  const fgObject = await sharp(fg.source)
    .ensureAlpha()
    .resize(fgInner, fgInner, { kernel: "lanczos3" })
    .png()
    .toBuffer();
  const fgPng = await sharp({
    create: {
      width: ICON_SIZE,
      height: ICON_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: fgObject, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await record(
    fg.entry,
    "icon-foreground",
    join(RESOURCES, "icon-foreground.png"),
    fgPng,
    0,
    sha256(fg.source),
  );

  // A flat colour (not generated art): the adaptive icon background is the forge charcoal.
  const bg = await sharp({
    create: { width: ICON_SIZE, height: ICON_SIZE, channels: 3, background: ICON_BACKGROUND },
  })
    .png()
    .toBuffer();
  await record(
    { ...fg.entry, generator: "code", round: 0 },
    "icon-background",
    join(RESOURCES, "icon-background.png"),
    bg,
    0,
    sha256(bg),
  );

  for (const [slot, file] of [
    ["splash", "splash.png"],
    ["splash-dark", "splash-dark.png"],
  ] as const) {
    const { entry, source } = need(slot);
    const data = await sharp(source)
      .removeAlpha()
      .resize(SPLASH_SIZE, SPLASH_SIZE, { fit: "cover", kernel: "lanczos3" })
      .png({ compressionLevel: 9 })
      .toBuffer();
    await record(entry, slot, join(RESOURCES, file), data, 0, sha256(source));
  }

  writeFileSync(join(EVIDENCE, "accepted-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(EVIDENCE, "art-report.json"),
    `${JSON.stringify({ quality: QUALITY, files: rows }, null, 2)}\n`,
  );
  console.table(
    rows.map((r) => ({
      slot: r.slot,
      size: `${r.width}x${r.height}`,
      bytes: r.bytes,
      alpha: r.transparent,
      gen: `${r.generator} r${r.round}`,
    })),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
