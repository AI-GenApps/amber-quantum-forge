/**
 * Converts the accepted generated art into the shipped files: WebP q82 at slot size into
 * src/art/files, PNG sources (icon, splash, adaptive icon) into resources. Masters are kept as
 * WebP q90 in the evidence folder. Deterministic and idempotent.
 *
 *   bun scripts/convert-art.ts [--inbox <dir>]
 *
 * The inbox holds manifest.json ([{ assetId, file, generator, round, source }]) and the accepted
 * PNGs. Only files named in the manifest are read; nothing else is touched.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { ART_SPECS, type Output, specOf, TILE_COUNT, TILE_MAX_BYTES } from "./art-spec";
import { discToTransparent, fitInSafeZone, flatBackground } from "./post";
import { cutTile, findTileBoxes } from "./tiles";

const DEFAULT_INBOX =
  "/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/drop-fuse/accepted";
const APP = resolve(import.meta.dirname, "..");
const EVIDENCE = resolve(APP, "../../.agents/resources/2026-12-13/merge-games/drop-fuse/G3");
const MASTER_DIR = join(EVIDENCE, "masters");
const SHIPPED_QUALITY = 82;
const MASTER_QUALITY = 90;
const SAFE_ZONE = 0.6;

interface ManifestEntry {
  assetId: string;
  file: string;
  generator: "codex" | "openart";
  round: number;
  source: string;
}

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

function write(path: string, data: Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

async function alphaInfo(
  data: Buffer,
): Promise<{ hasAlpha: boolean; cornerAlpha: number[]; transparentShare: number }> {
  const raw = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = raw.info;
  const a = (x: number, y: number): number => raw.data[(y * width + x) * 4 + 3] ?? 255;
  let clear = 0;
  for (let i = 3; i < raw.data.length; i += 4) if ((raw.data[i] ?? 255) < 8) clear++;
  const meta = await sharp(data).metadata();
  return {
    hasAlpha: meta.hasAlpha === true,
    cornerAlpha: [a(0, 0), a(width - 1, 0), a(0, height - 1), a(width - 1, height - 1)],
    transparentShare: Number((clear / (width * height)).toFixed(3)),
  };
}

async function render(output: Output, source: Buffer, transparent: boolean): Promise<Buffer> {
  const base = transparent ? sharp(source).ensureAlpha() : sharp(source).removeAlpha();
  const resized = base.resize(output.width, output.height, { fit: "cover", kernel: "lanczos3" });
  if (output.format === "png") return resized.png({ compressionLevel: 9 }).toBuffer();
  return resized
    .webp({ quality: SHIPPED_QUALITY, effort: 6, smartSubsample: true, alphaQuality: 90 })
    .toBuffer();
}

async function main(): Promise<void> {
  const flag = process.argv.indexOf("--inbox");
  const inbox = resolve(flag >= 0 ? (process.argv[flag + 1] ?? DEFAULT_INBOX) : DEFAULT_INBOX);
  const manifestPath = join(inbox, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`No manifest at ${manifestPath}`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as ManifestEntry[];
  mkdirSync(MASTER_DIR, { recursive: true });
  copyFileSync(manifestPath, join(EVIDENCE, "accepted-manifest.json"));

  const rows: Array<Record<string, unknown>> = [];
  const failures: string[] = [];
  const record = async (
    entry: ManifestEntry,
    output: Output,
    data: Buffer,
    transparent: boolean,
  ): Promise<void> => {
    const outPath = join(APP, output.path);
    write(outPath, data);
    const meta = await sharp(data).metadata();
    const alpha = await alphaInfo(data);
    if (meta.width !== output.width || meta.height !== output.height)
      failures.push(`${output.path}: ${meta.width}x${meta.height}`);
    if (data.length > output.maxBytes)
      failures.push(`${output.path}: ${data.length} bytes over cap`);
    if (transparent && !alpha.hasAlpha) failures.push(`${output.path}: no alpha`);
    if (!transparent && alpha.hasAlpha) failures.push(`${output.path}: unexpected alpha`);
    rows.push({
      slot: entry.assetId,
      generator: entry.generator,
      round: entry.round,
      path: output.path,
      format: output.format,
      width: meta.width,
      height: meta.height,
      bytes: data.length,
      cap: Number.isFinite(output.maxBytes) ? output.maxBytes : null,
      sha256: sha256(data).slice(0, 16),
      ...alpha,
    });
  };

  for (const entry of manifest) {
    const spec = specOf(entry.assetId);
    if (spec === undefined) throw new Error(`Unknown slot id in manifest: ${entry.assetId}`);
    let source: Buffer = readFileSync(join(inbox, entry.file));
    const sourceMeta = await sharp(source).metadata();
    const aspect = (sourceMeta.width ?? 1) / (sourceMeta.height ?? 1);
    if (Math.abs(aspect / spec.aspect - 1) > 0.05)
      throw new Error(
        `${entry.assetId}: aspect ${aspect.toFixed(3)}, expected ${spec.aspect.toFixed(3)}`,
      );
    await sharp(source)
      .webp({ quality: MASTER_QUALITY, effort: 6, smartSubsample: true })
      .toFile(join(MASTER_DIR, `${entry.assetId}.webp`));

    if (entry.assetId === "daily-medallion") source = await discToTransparent(source);
    if (entry.assetId === "icon-foreground") {
      const safe = await fitInSafeZone(source, 1024, SAFE_ZONE);
      await record(entry, spec.outputs[0] as Output, safe, true);
      continue;
    }
    if (entry.assetId === "tile-sheet") {
      const boxes = await findTileBoxes(source);
      if (boxes.length !== TILE_COUNT) throw new Error(`tile sheet: ${boxes.length} tiles`);
      for (const [index, box] of boxes.entries()) {
        const data = await cutTile(source, box);
        await record(
          entry,
          {
            path: `src/art/files/tile-${index + 1}.webp`,
            width: 128,
            height: 128,
            format: "webp",
            maxBytes: TILE_MAX_BYTES,
          },
          data,
          true,
        );
      }
      continue;
    }
    for (const output of spec.outputs)
      await record(entry, output, await render(output, source, spec.transparent), spec.transparent);
  }

  // The adaptive icon background layer is a flat code-drawn colour, not generated art.
  write(join(APP, "resources/icon-background.png"), await flatBackground(1024));

  const missing = ART_SPECS.filter((s) => !manifest.some((m) => m.assetId === s.id)).map(
    (s) => s.id,
  );
  if (missing.length > 0) failures.push(`missing slots: ${missing.join(", ")}`);
  rows.sort((a, b) => String(a.path).localeCompare(String(b.path)));
  const totalWebp = rows
    .filter((r) => String(r.path).startsWith("src/art/files/"))
    .reduce((sum, r) => sum + Number(r.bytes), 0);
  writeFileSync(
    join(EVIDENCE, "report.json"),
    `${JSON.stringify({ shippedQuality: SHIPPED_QUALITY, masterQuality: MASTER_QUALITY, bundledBytes: totalWebp, failures, files: rows }, null, 2)}\n`,
  );
  console.table(
    rows.map((r) => ({
      path: r.path,
      size: `${r.width}x${r.height}`,
      bytes: r.bytes,
      alpha: r.hasAlpha,
      gen: `${r.generator} r${r.round}`,
    })),
  );
  console.log(`bundled art bytes: ${totalWebp}`);
  if (failures.length > 0) {
    console.error(failures);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
