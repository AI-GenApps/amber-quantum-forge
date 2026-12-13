import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");

// Bundles a tiny app that imports the engine worker both ways Vite supports, and checks Vite
// emitted a separate worker chunk containing the engine (the UCI banner string proves it).
const bundle = async (entry: string): Promise<{ files: string[]; dir: string }> => {
  const dir = mkdtempSync(join(tmpdir(), "chess-engine-vite-"));
  await build({
    root,
    logLevel: "silent",
    configFile: false,
    build: {
      outDir: dir,
      emptyOutDir: true,
      minify: false,
      lib: { entry: resolve(root, entry), formats: ["es"], fileName: "app" },
    },
    worker: { format: "es" },
  });
  const walk = (base: string): string[] =>
    readdirSync(base).flatMap((name) => {
      const full = join(base, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  return { dir, files: walk(dir) };
};

describe("vite worker build", () => {
  it.each([
    ["?worker import", "test/vite-smoke/main.ts"],
    ["new Worker(new URL(...))", "test/vite-smoke/main-url.ts"],
  ])("emits an engine worker for the %s form", async (_label, entry) => {
    const { dir, files } = await bundle(entry);
    try {
      const worker = files.find((file) => /worker/i.test(file) && file.endsWith(".js"));
      expect(worker, files.join("\n")).toBeDefined();
      const { readFileSync } = await import("node:fs");
      const source = readFileSync(worker as string, "utf8");
      expect(source).toContain("uciok");
      expect(source).toContain("bestmove");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
