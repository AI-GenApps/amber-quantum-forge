import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { validateBundleEntries, validateZip, zipEntrySizes } from "./playables";
import { playablesViteConfig } from "./playables-vite.mjs";

const sdkUrl = "https://www.youtube.com/game_api/v1";
const entry = (path: string, content: string, size = content.length) => ({ path, content, size });

test("YouTube Vite mode uses relative paths, hides VITE env and injects the SDK before modules", () => {
  const config = playablesViteConfig("youtube");
  expect(config.base).toBe("./");
  expect(config.envPrefix).toBe("YOUTUBE_UNUSED_");
  expect(config.plugins).toHaveLength(1);
  const html = config.plugins[0]?.transformIndexHtml(
    '<html><head></head><body><script type="module" src="/src/main.ts"></script></body></html>',
  );
  expect(html).toContain(`<head>\n    <script src="${sdkUrl}"></script>`);
  expect(html.indexOf(sdkUrl)).toBeLessThan(html.indexOf('type="module"'));
});

test("regular Vite mode keeps its root base and omits the Playables SDK", () => {
  const config = playablesViteConfig("production");
  expect(config.base).toBe("/");
  expect(config.envPrefix).toBeUndefined();
  expect(config.plugins).toHaveLength(0);
});

test("bundle validation requires a root entry, valid files and relative references", () => {
  expect(() =>
    validateBundleEntries([
      entry(
        "index.html",
        `<head><script src="${sdkUrl}"></script><script type="module" src="./assets/main.js"></script></head>`,
      ),
      entry("assets/main.js", 'import "./chunk.js";'),
      entry("assets/chunk.js", "export {};"),
    ]),
  ).not.toThrow();
});

test("bundle validation rejects runtime root asset references", () => {
  expect(() =>
    validateBundleEntries([
      entry(
        "index.html",
        `<head><script src="${sdkUrl}"></script><script type="module" src="./main.js"></script></head>`,
      ),
      entry("main.js", 'const font = "/fonts/game.woff2";'),
      entry("fonts/game.woff2", ""),
    ]),
  ).toThrow("Bundle paths must be relative");
});

test("ZIP size listing parser accepts common Info-ZIP date formats", () => {
  const sizes = zipEntrySizes(
    [
      "       123  12-15-2026 07:30   assets/month-day-long.js",
      "       456  12-15-26 07:30   assets/month-day-short.js",
      "       789  2026-12-15 07:30   assets/year-first.js",
    ].join("\n"),
  );
  expect(sizes.get("assets/month-day-long.js")).toBe(123);
  expect(sizes.get("assets/month-day-short.js")).toBe(456);
  expect(sizes.get("assets/year-first.js")).toBe(789);
});

test("bundle validation rejects wrapper folders, absolute paths, missing files and remote refs", () => {
  expect(() =>
    validateBundleEntries([
      entry(
        "dist/index.html",
        `<head><script src="${sdkUrl}"></script><script type="module" src="/assets/main.js"></script></head>`,
      ),
      entry("assets/main.js", 'fetch("https://example.test/save");'),
    ]),
  ).toThrow(
    /index\.html at its root|Unsupported bundle path|Bundle paths must be relative|External bundle reference/,
  );
  expect(() =>
    validateBundleEntries([
      entry(
        "index.html",
        `<script src="${sdkUrl}"></script><script type="module" src="./../main.js"></script>`,
      ),
      entry("main.js", "export {};"),
    ]),
  ).toThrow("Bundle path escapes its root");
});

test("bundle validation enforces Google's individual file and file count limits", () => {
  expect(() =>
    validateBundleEntries([
      entry(
        "index.html",
        `<head><script src="${sdkUrl}"></script><script type="module" src="./main.js"></script></head>`,
      ),
      entry("main.js", "", 30 * 1024 * 1024),
    ]),
  ).toThrow("File must be smaller than 30 MiB");
  const tooMany = [
    entry("index.html", `<script src="${sdkUrl}"></script>`),
    ...Array.from({ length: 8000 }, (_, i) => entry(`f${i}.txt`, "")),
  ];
  expect(() => validateBundleEntries(tooMany)).toThrow("more than 8000 files");
});

test("ZIP validation checks the archive format and root entry", async () => {
  const cacheDir = join(import.meta.dir, "../../node_modules/.cache");
  await mkdir(cacheDir, { recursive: true });
  const testDir = await mkdtemp(join(cacheDir, "playables-tests-"));
  const siteDir = join(testDir, "site");
  await mkdir(siteDir, { recursive: true });
  const zipPath = join(testDir, "valid.zip");
  try {
    await writeFile(
      join(siteDir, "index.html"),
      `<head><script src="${sdkUrl}"></script><script type="module" src="./main.js"></script></head>`,
    );
    await writeFile(join(siteDir, "main.js"), "export {};");
    const zip = Bun.spawnSync(["zip", "-qr", "-X", zipPath, "index.html", "main.js"], {
      cwd: siteDir,
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(zip.exitCode).toBe(0);
    const entries = await validateZip(zipPath);
    expect(entries.map(({ path }) => path)).toEqual(["index.html", "main.js"]);
  } finally {
    await rm(testDir, { recursive: true, force: true });
  }
});
