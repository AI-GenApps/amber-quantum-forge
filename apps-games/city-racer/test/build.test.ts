// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { expect, it } from "vitest";

const root = join(import.meta.dirname, "..");

const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

it("builds to at most 8.5 MB, 3.2 MB gzipped", async () => {
  const out = mkdtempSync(join(tmpdir(), "racer-build-"));
  try {
    await build({ root, logLevel: "error", build: { outDir: out, emptyOutDir: true } });
    let raw = 0;
    let packed = 0;
    // Every file, including chunks the game never asks for, so this errs on the high side.
    for (const file of filesIn(out)) {
      const data = readFileSync(file);
      raw += data.length;
      packed += gzipSync(data).length;
    }
    console.info(`build: ${(raw / 1e6).toFixed(2)} MB, ${(packed / 1e6).toFixed(2)} MB gzipped`);
    expect(raw).toBeLessThanOrEqual(8_500_000);
    expect(packed).toBeLessThanOrEqual(3_200_000);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 180_000);

it("imports Babylon only by deep path", () => {
  for (const file of filesIn(join(root, "src")))
    expect(readFileSync(file, "utf8"), file).not.toMatch(
      /["']@babylonjs\/core["']|["']@babylonjs\/core\/index/,
    );
});
