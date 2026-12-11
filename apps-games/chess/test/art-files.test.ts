import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ART_SLOTS, type SlotId } from "../src/art/slots";
import { makeVp8x, parseWebp } from "./helpers/webp";

const ROOT = join(import.meta.dirname, "..");
const FILES = join(ROOT, "src/art/files");
const RESOURCES = join(ROOT, "resources");
const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 8 * 1024 * 1024;

const RATIO: Readonly<Record<SlotId, number>> = {
  icon: 1,
  "key-art": 2 / 3,
  "backdrop-studio": 2 / 3,
  "backdrop-parlor": 2 / 3,
  "backdrop-library": 2 / 3,
  "backdrop-tournament": 2 / 3,
  "portrait-novice": 3 / 4,
  "portrait-club": 3 / 4,
  "portrait-tactician": 3 / 4,
  "portrait-candidate": 3 / 4,
  "portrait-master": 3 / 4,
  "daily-medallion": 1,
  "feature-graphic": 3 / 2,
};

const MAX_WIDTH: Readonly<Partial<Record<SlotId, number>>> = {
  "key-art": 1080,
  "backdrop-studio": 1080,
  "backdrop-parlor": 1080,
  "backdrop-library": 1080,
  "backdrop-tournament": 1080,
  "portrait-novice": 960,
  "portrait-club": 960,
  "portrait-tactician": 960,
  "portrait-candidate": 960,
  "portrait-master": 960,
  "daily-medallion": 512,
};

const NEEDS_ALPHA = new Set<SlotId>([
  "portrait-novice",
  "portrait-club",
  "portrait-tactician",
  "portrait-candidate",
  "portrait-master",
  "daily-medallion",
]);

const shipped = (): string[] =>
  existsSync(FILES) ? readdirSync(FILES).filter((name) => name.endsWith(".webp")) : [];

describe("webp header parser", () => {
  it("reads size and alpha from an extended header", () => {
    expect(parseWebp(makeVp8x(960, 1280, true))).toEqual({ width: 960, height: 1280, alpha: true });
    expect(parseWebp(makeVp8x(1024, 1536, false))).toEqual({
      width: 1024,
      height: 1536,
      alpha: false,
    });
  });

  it("rejects non-webp bytes", () => {
    expect(parseWebp(new Uint8Array(64))).toBeNull();
    expect(
      parseWebp(Uint8Array.from(Buffer.from("\x89PNG\r\n\x1a\n".repeat(8), "latin1"))),
    ).toBeNull();
  });
});

describe("shipped art files", () => {
  it("only holds files named after in-app slots", () => {
    const inApp = new Set(ART_SLOTS.filter((entry) => entry.inApp).map((entry) => entry.file));
    for (const name of shipped()) expect(inApp.has(name), name).toBe(true);
  });

  it("keeps every file valid, sized to its slot and under budget", () => {
    let total = 0;
    for (const name of shipped()) {
      const id = name.replace(/\.webp$/, "") as SlotId;
      const path = join(FILES, name);
      const bytes = readFileSync(path);
      expect(statSync(path).size, name).toBeLessThanOrEqual(MAX_FILE);
      total += bytes.length;
      const info = parseWebp(bytes);
      expect(info, `${name} is a valid webp`).not.toBeNull();
      if (info === null) continue;
      expect(Math.abs(info.width / info.height / RATIO[id] - 1), name).toBeLessThanOrEqual(0.02);
      expect(info.width, name).toBeLessThanOrEqual(MAX_WIDTH[id] ?? 4096);
      if (NEEDS_ALPHA.has(id)) expect(info.alpha, `${name} has alpha`).toBe(true);
    }
    expect(total).toBeLessThanOrEqual(MAX_TOTAL);
  });

  it("gives the five portraits identical dimensions", () => {
    const sizes = shipped()
      .filter((name) => name.startsWith("portrait-"))
      .map((name) => parseWebp(readFileSync(join(FILES, name))))
      .map((info) => `${info?.width}x${info?.height}`);
    expect(new Set(sizes).size).toBeLessThanOrEqual(1);
  });

  it("keeps the store masters outside the web bundle", () => {
    for (const name of ["icon.webp", "feature-graphic.webp"]) {
      expect(shipped()).not.toContain(name);
    }
    if (existsSync(RESOURCES)) {
      for (const name of readdirSync(RESOURCES)) {
        expect(statSync(join(RESOURCES, name)).size, name).toBeLessThanOrEqual(MAX_FILE * 4);
      }
    }
  });
});
