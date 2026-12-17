import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PORTAL_IDS, PORTALS, portalFromMode } from "./portals";
import { type BundleEntry, validateEntries } from "./validate";

const entry = (path: string, content = "", size = content.length): BundleEntry => ({
  path,
  size,
  content,
});

const sdkHead = (url: string): string =>
  `<!doctype html><html><head><script src="${url}"></script><script type="module" src="./assets/a.js"></script></head><body></body></html>`;

const good = (portal: (typeof PORTAL_IDS)[number]): BundleEntry[] => {
  const url = PORTALS[portal].sdkUrl;
  const index = url
    ? sdkHead(url)
    : `<!doctype html><html><head><script type="module" src="./assets/a.js"></script></head></html>`;
  return [
    entry("index.html", index),
    entry("assets/a.js", 'import("./b.js");'),
    entry("assets/b.js", "export {};"),
    ...(PORTALS[portal].extraFile ? [entry(PORTALS[portal].extraFile as string, "{}")] : []),
  ];
};

describe("portalFromMode", () => {
  test("knows portal-<id> and the bare ids the shared Playgama and YouTube packagers use", () => {
    expect(portalFromMode("portal-playgama")).toBe("playgama");
    expect(portalFromMode("playgama")).toBe("playgama");
    expect(portalFromMode("youtube")).toBe("youtube");
    expect(portalFromMode("portal-itch")).toBe("itch");
    expect(portalFromMode("production")).toBeNull();
    expect(portalFromMode("development")).toBeNull();
    expect(portalFromMode("portal-nope")).toBeNull();
  });
});

describe("validateEntries", () => {
  for (const portal of PORTAL_IDS) {
    test(`${portal}: accepts a clean bundle`, () => {
      expect(validateEntries(portal, good(portal)).errors).toEqual([]);
    });
  }

  test("rejects hidden files and folders, key files and .env files", () => {
    for (const path of [
      ".env",
      ".env.local",
      "assets/.env.production",
      ".git/config",
      ".hidden/a.js",
      "assets/.DS_Store",
      "cert.pem",
      "assets/private.key",
      "assets/PRIVATE.KEY",
    ]) {
      const errors = validateEntries("itch", [...good("itch"), entry(path, "x")]).errors;
      expect(errors.some((error) => error.includes(path))).toBe(true);
    }
    // Ordinary names that merely contain those words are fine.
    const fine = validateEntries("itch", [
      ...good("itch"),
      entry("assets/keyboard.js", "export {};"),
      entry("assets/env.js", "export {};"),
    ]);
    expect(fine.errors).toEqual([]);
  });

  test("fails the YouTube bundle when a script reads navigator.language, and only YouTube", () => {
    const withLocale = (portal: (typeof PORTAL_IDS)[number]): string[] =>
      validateEntries(portal, [
        ...good(portal),
        entry("assets/web.js", "x=navigator.language.split('-')"),
      ]).errors;
    expect(withLocale("youtube").join()).toContain("navigator.language");
    expect(withLocale("itch")).toEqual([]);
  });

  test("needs index.html at the root", () => {
    const bundle = good("itch").filter((e) => e.path !== "index.html");
    expect(validateEntries("itch", bundle).errors.join()).toContain(
      "index.html must be at the root",
    );
  });

  test("rejects root-absolute paths, missing files and outside links", () => {
    const bundle = [
      entry(
        "index.html",
        `<script type="module" src="/assets/a.js"></script><img src="https://example.com/x.png">`,
      ),
      entry("assets/a.js", 'import("./gone.js")'),
    ];
    const errors = validateEntries("itch", bundle).errors.join("\n");
    expect(errors).toContain("absolute path /assets/a.js");
    expect(errors).toContain("outside link https://example.com/x.png");
    expect(errors).toContain("missing file ./gone.js");
  });

  test("rejects a folder URL (itch.io answers 403 for those)", () => {
    const bundle = [...good("itch"), entry("page.html", '<a href="assets/">x</a>')];
    expect(validateEntries("itch", bundle).errors.join()).toContain("points at a folder");
  });

  test("the SDK script must be first in <head>, plain, and present", () => {
    const url = PORTALS.crazygames.sdkUrl as string;
    const late = `<head><script type="module" src="./assets/a.js"></script><script src="${url}"></script></head>`;
    expect(
      validateEntries("crazygames", [
        ...good("crazygames").slice(1),
        entry("index.html", late),
      ]).errors.join(),
    ).toContain("first script");
    const deferred = `<head><script defer src="${url}"></script><script type="module" src="./assets/a.js"></script></head>`;
    expect(
      validateEntries("crazygames", [
        ...good("crazygames").slice(1),
        entry("index.html", deferred),
      ]).errors.join(),
    ).toContain("load plainly");
    const none = `<head><script type="module" src="./assets/a.js"></script></head>`;
    expect(
      validateEntries("crazygames", [
        ...good("crazygames").slice(1),
        entry("index.html", none),
      ]).errors.join(),
    ).toContain(url);
  });

  test("one portal's SDK is not accepted in another portal's bundle", () => {
    const bundle = [
      ...good("itch").slice(1),
      entry("index.html", sdkHead(PORTALS.youtube.sdkUrl as string)),
    ];
    expect(validateEntries("itch", bundle).errors.join()).toContain("another site");
  });

  test("Playgama needs its config file, as a JSON object, and Latin names", () => {
    const missing = good("playgama").filter((e) => e.path !== "playgama-bridge-config.json");
    expect(validateEntries("playgama", missing).errors.join()).toContain(
      "playgama-bridge-config.json must be next to index.html",
    );
    const bad = [...missing, entry("playgama-bridge-config.json", "[]")];
    expect(validateEntries("playgama", bad).errors.join()).toContain("JSON object");
    const accents = [...good("playgama"), entry("assets/café.png", "", 3)];
    expect(validateEntries("playgama", accents).errors.join()).toContain("allows only letters");
  });

  test("applies each portal's limits", () => {
    const many = [
      ...good("itch"),
      ...Array.from({ length: 1000 }, (_, i) => entry(`f/${i}.png`, "", 1)),
    ];
    expect(validateEntries("itch", many).errors.join()).toContain("allows 1000");
    const crazy = [
      ...good("crazygames"),
      ...Array.from({ length: 1500 }, (_, i) => entry(`f/${i}.png`, "", 1)),
    ];
    expect(validateEntries("crazygames", crazy).errors.join()).toContain("allows 1500");
    const big = [...good("youtube"), entry("assets/big.bin", "", 30 * 1024 * 1024)];
    expect(validateEntries("youtube", big).errors.join()).toContain("file over");
    const medium = [...good("youtube"), entry("assets/medium.bin", "", 600 * 1024)];
    const result = validateEntries("youtube", medium);
    expect(result.errors).toEqual([]);
    expect(result.warnings.join()).toContain("assets/medium.bin");
    const long = [...good("itch"), entry(`${"d/".repeat(130)}x.png`, "", 1)];
    expect(validateEntries("itch", long).errors.join()).toContain("longer than 240");
  });

  test("rejects a service worker, source maps, analytics and Firebase hosts", () => {
    const bundle = [
      ...good("itch"),
      entry("sw.js", "self.addEventListener('fetch', () => {})"),
      entry("assets/a.js.map", "{}"),
      entry(
        "assets/c.js",
        'fetch("https://www.googletagmanager.com/gtag/js"); navigator.serviceWorker.register("x")',
      ),
    ];
    const errors = validateEntries("itch", bundle).errors.join("\n");
    expect(errors).toContain("must not ship: sw.js");
    expect(errors).toContain("must not ship: assets/a.js.map");
    expect(errors).toContain("assets/c.js mentions googletagmanager.com");
    expect(errors).toContain("assets/c.js uses a service worker");
  });
});

describe("a portal build ignores the environment", () => {
  test("VITE_* values in the shell do not reach the bundle", () => {
    const out = mkdtempSync(join(tmpdir(), "glimmerhorn-portal-"));
    try {
      const result = Bun.spawnSync(
        ["bunx", "vite", "build", "--mode", "portal-itch", "--outDir", out, "--emptyOutDir"],
        {
          cwd: resolve(import.meta.dir, "../../apps-games/crowd-cannon"),
          env: {
            ...process.env,
            VITE_API_BASE_URL: "https://sentinel-api.invalid",
            VITE_FIREBASE_API_KEY: "sentinel-firebase-key",
            VITE_FIREBASE_AUTH_DOMAIN: "sentinel.invalid",
            VITE_FIREBASE_PROJECT_ID: "sentinel-project",
            VITE_FIREBASE_APP_ID: "sentinel-app",
          },
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      expect(result.exitCode).toBe(0);
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((name) =>
          statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)],
        );
      for (const file of walk(out).filter((f) => /\.(?:js|html|json)$/.test(f))) {
        const text = readFileSync(file, "utf8");
        expect(text).not.toContain("sentinel");
      }
      expect(walk(out).some((file) => file.endsWith("sw.js"))).toBe(false);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});
