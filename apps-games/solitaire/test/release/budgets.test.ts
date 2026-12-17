import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  APP_DIR,
  BUDGETS,
  buildChunks,
  M6_EVIDENCE_DIR,
  rel,
  sizeOf,
  WRITE_EVIDENCE,
  walk,
} from "./paths";

const ART_EXT = /\.(webp|png|jpe?g|avif|svg)$/i;
const AUDIO_EXT = /\.(mp3|ogg|wav|m4a|opus)$/i;

const total = (paths: string[]): number => paths.reduce((sum, path) => sum + sizeOf(path), 0);

describe("size budgets", () => {
  it("stays inside the JS, art and font budgets and, with WRITE_EVIDENCE=1, writes budgets.json", async () => {
    const chunks = await buildChunks();
    const js = chunks
      .map((chunk) => ({
        file: chunk.fileName,
        raw: Buffer.byteLength(chunk.code),
        gzip: gzipSync(chunk.code).length,
      }))
      .sort((a, b) => a.file.localeCompare(b.file));
    const jsGzip = js.reduce((sum, chunk) => sum + chunk.gzip, 0);

    const art = [
      ...walk(join(APP_DIR, "src", "art", "files")),
      ...walk(join(APP_DIR, "public")),
    ].filter((path) => ART_EXT.test(path));
    const audio = walk(join(APP_DIR, "public")).filter((path) => AUDIO_EXT.test(path));
    const fonts = walk(join(APP_DIR, "public", "fonts")).filter((path) => path.endsWith(".woff2"));

    const report = {
      budgets: BUDGETS,
      js: { chunks: js, gzipBytes: jsGzip, rawBytes: js.reduce((s, c) => s + c.raw, 0) },
      art: { files: art.map((p) => ({ file: rel(p), bytes: sizeOf(p) })), bytes: total(art) },
      audioFiles: audio.length,
      fonts: fonts.map((path) => ({ file: rel(path), bytes: sizeOf(path) })),
    };
    if (WRITE_EVIDENCE) {
      mkdirSync(M6_EVIDENCE_DIR, { recursive: true });
      writeFileSync(join(M6_EVIDENCE_DIR, "budgets.json"), `${JSON.stringify(report, null, 2)}\n`);
    }

    const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;
    console.log(
      [
        ["Budget", "Actual", "Limit"],
        ["JS gzip", kb(jsGzip), kb(BUDGETS.jsGzipBytes)],
        ["Art", kb(report.art.bytes), kb(BUDGETS.artBytes)],
        ...fonts.map((path) => [basename(path), kb(sizeOf(path)), kb(BUDGETS.fontBytes)]),
      ]
        .map((row) => row.map((cell, i) => cell.padEnd(i === 0 ? 28 : 14)).join(""))
        .join("\n"),
    );

    expect(js.length).toBeGreaterThan(0);
    expect(jsGzip).toBeLessThanOrEqual(BUDGETS.jsGzipBytes);
    expect(report.art.bytes).toBeLessThanOrEqual(BUDGETS.artBytes);
    expect(fonts).toHaveLength(2);
    for (const font of fonts) {
      expect(sizeOf(font), rel(font)).toBeLessThanOrEqual(BUDGETS.fontBytes);
    }
  }, 120000);

  it("ships no audio files: every sound is synthesised in code", () => {
    expect(walk(join(APP_DIR, "public")).filter((path) => AUDIO_EXT.test(path))).toEqual([]);
  });
});
