import { expect, test } from "bun:test";
import { validatePlaygamaEntries, zipEntrySizes } from "./playgama";
import { PLAYGAMA_BRIDGE_URL, PLAYGAMA_CONFIG_FILE, playgamaViteConfig } from "./playgama-vite.mjs";

const entry = (path: string, content: string, size = content.length) => ({ path, content, size });

test("Playgama Vite mode uses relative paths, hides VITE env, injects Bridge first, and emits config", () => {
  const config = playgamaViteConfig("playgama", { platforms: {} });
  expect(config.base).toBe("./");
  expect(config.envPrefix).toBe("PLAYGAMA_UNUSED_");
  expect(config.plugins).toHaveLength(1);

  const plugin = config.plugins[0] as {
    transformIndexHtml: (html: string) => string;
    generateBundle: (this: { emitFile: (asset: Record<string, unknown>) => void }) => void;
  };
  const html = plugin.transformIndexHtml(
    '<html><head><title>Game</title></head><body><script type="module" src="/src/main.ts"></script></body></html>',
  );
  expect(html).toContain(`<head>\n    <script src="${PLAYGAMA_BRIDGE_URL}"></script>`);
  expect(html.indexOf(PLAYGAMA_BRIDGE_URL)).toBeLessThan(html.indexOf('type="module"'));

  const emitted: Array<Record<string, unknown>> = [];
  plugin.generateBundle.call({ emitFile: (asset) => emitted.push(asset) });
  expect(emitted).toEqual([
    {
      type: "asset",
      fileName: PLAYGAMA_CONFIG_FILE,
      source: '{\n  "platforms": {}\n}\n',
    },
  ]);
});

test("regular Vite mode keeps root base and omits Playgama Bridge", () => {
  const config = playgamaViteConfig("production");
  expect(config.base).toBe("/");
  expect(config.envPrefix).toBeUndefined();
  expect(config.plugins).toHaveLength(0);
});

test("bundle validation passes for a valid Playgama bundle", () => {
  expect(() =>
    validatePlaygamaEntries([
      entry(
        "index.html",
        `<html><head><script src="${PLAYGAMA_BRIDGE_URL}"></script><script type="module" src="./assets/main.js"></script></head></html>`,
      ),
      entry(PLAYGAMA_CONFIG_FILE, "{}"),
      entry("assets/main.js", 'import "./chunk.js";'),
      entry("assets/chunk.js", "export {};"),
    ]),
  ).not.toThrow();
});

test("bundle validation requires playgama-bridge-config.json and synchronous Bridge script", () => {
  expect(() =>
    validatePlaygamaEntries([
      entry(
        "index.html",
        `<html><head><script defer src="${PLAYGAMA_BRIDGE_URL}"></script><script type="module" src="./main.js"></script></head></html>`,
      ),
      entry("main.js", "export {};"),
    ]),
  ).toThrow(/playgama-bridge-config\.json|synchronously/);
});

test("bundle validation rejects root asset paths, non-Latin filenames, and external analytics", () => {
  expect(() =>
    validatePlaygamaEntries([
      entry(
        "index.html",
        `<html><head><script src="${PLAYGAMA_BRIDGE_URL}"></script><script type="module" src="./main.js"></script></head></html>`,
      ),
      entry(PLAYGAMA_CONFIG_FILE, "{}"),
      entry(
        "main.js",
        'const font = "/fonts/game.woff2"; const ga = "https://www.googletagmanager.com/gtag/js";',
      ),
      entry("fonts/game.woff2", ""),
      entry("assets/игра.png", ""),
    ]),
  ).toThrow(/Bundle paths must be relative|External analytics|Latin characters/);
});

test("bundle validation rejects source maps, .env files, and dotfiles", () => {
  const base = [
    entry(
      "index.html",
      `<html><head><script src="${PLAYGAMA_BRIDGE_URL}"></script><script type="module" src="./main.js"></script></head></html>`,
    ),
    entry(PLAYGAMA_CONFIG_FILE, "{}"),
    entry("main.js", "export {};"),
  ];
  expect(() => validatePlaygamaEntries(base)).not.toThrow();
  expect(() => validatePlaygamaEntries([...base, entry("main.js.map", "{}")])).toThrow(
    /Source maps are forbidden/,
  );
  expect(() => validatePlaygamaEntries([...base, entry("assets/Chunk.JS.MAP", "{}")])).toThrow(
    /Source maps are forbidden/,
  );
  expect(() => validatePlaygamaEntries([...base, entry(".env.production", "KEY=1")])).toThrow(
    /Hidden files/,
  );
  expect(() => validatePlaygamaEntries([...base, entry(".DS_Store", "")])).toThrow(/Hidden files/);
  expect(() => validatePlaygamaEntries([...base, entry("assets/.DS_Store", "")])).toThrow(
    /Hidden files/,
  );
  expect(() => validatePlaygamaEntries([...base, entry(".git/config", "")])).toThrow(
    /Hidden files/,
  );
});

test("ZIP size listing parser parses Info-ZIP listings", () => {
  const sizes = zipEntrySizes(
    [
      "       123  12-16-2026 07:30   index.html",
      "       456  2026-12-16 07:30   playgama-bridge-config.json",
    ].join("\n"),
  );
  expect(sizes.get("index.html")).toBe(123);
  expect(sizes.get("playgama-bridge-config.json")).toBe(456);
});
