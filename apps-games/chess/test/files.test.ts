import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const MAX_LINES = 300;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return ["node_modules", "dist", "android", "ios"].includes(entry.name)
        ? []
        : sourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });

const lineCount = (file: string): number => {
  const text = readFileSync(file, "utf8");
  return text.endsWith("\n") ? text.split("\n").length - 1 : text.split("\n").length;
};

describe("repository rules", () => {
  it("keeps every source and test file within 300 lines", () => {
    const files = [...sourceFiles(join(ROOT, "src")), ...sourceFiles(join(ROOT, "test"))];
    expect(files.length).toBeGreaterThan(80);
    const long = files
      .map((file) => ({ file: file.slice(ROOT.length), lines: lineCount(file) }))
      .filter((entry) => entry.lines > MAX_LINES);
    expect(long).toEqual([]);
  });

  it("uses no any type in application code", () => {
    const offenders = sourceFiles(join(ROOT, "src")).filter((file) =>
      /:\s*any\b|\bas any\b|<any>|\bany\[\]/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("never reaches for a browser engine or network in application code", () => {
    const offenders = sourceFiles(join(ROOT, "src")).filter((file) =>
      /\bfetch\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
