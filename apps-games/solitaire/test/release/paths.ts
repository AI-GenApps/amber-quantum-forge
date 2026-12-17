import { type Dirent, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { build } from "vite";

export const BUDGETS = {
  jsGzipBytes: 300 * 1024,
  artBytes: 8 * 1024 * 1024,
  fontBytes: 120 * 1024,
} as const;

export const APP_DIR = join(import.meta.dirname, "..", "..");
export const REPO_ROOT = join(APP_DIR, "..", "..");
export const KB_DIR = join(REPO_ROOT, ".agents", "games", "solitaire");
/**
 * Evidence files under .agents/resources are committed; a plain test run must not rewrite them.
 * Set WRITE_EVIDENCE=1 to regenerate them (and then check the diff before committing).
 */
export const WRITE_EVIDENCE = process.env.WRITE_EVIDENCE === "1";

export const M6_EVIDENCE_DIR = join(
  REPO_ROOT,
  ".agents",
  "resources",
  "2026-12-13",
  "solitaire",
  "M6",
);

export const walk = (dir: string): string[] => {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : walk(path);
      return [path];
    })
    .sort();
};

export const sizeOf = (path: string): number => statSync(path).size;
export const rel = (path: string): string => relative(REPO_ROOT, path);

export interface BuiltChunk {
  fileName: string;
  code: string;
}

/** Builds the app in memory (nothing is written) and returns its JS chunks. */
export const buildChunks = async (): Promise<BuiltChunk[]> => {
  const result = await build({
    root: APP_DIR,
    configFile: join(APP_DIR, "vite.config.ts"),
    logLevel: "silent",
    mode: "production",
    build: { write: false, reportCompressedSize: false },
  });
  const chunks: BuiltChunk[] = [];
  for (const output of Array.isArray(result) ? result : [result]) {
    if (!("output" in output)) continue;
    for (const item of output.output) {
      if (item.type === "chunk") chunks.push({ fileName: item.fileName, code: item.code });
    }
  }
  return chunks;
};
