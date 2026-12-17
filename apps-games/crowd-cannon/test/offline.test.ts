import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { precacheList, WORKER_FILE, workerSource } from "../vite/offline";

describe("the offline service worker of the production build", () => {
  it("lists every built file under the base, the page as the bare base, and never the worker or source maps", () => {
    const urls = precacheList(
      [
        "index.html",
        "favicon.png",
        "assets/a-1.js",
        "assets/a-1.js.map",
        WORKER_FILE,
        "assets/k.webp",
      ],
      "/",
    );
    expect(urls).toEqual(["/", "/assets/a-1.js", "/assets/k.webp", "/favicon.png"]);
    expect(precacheList(["index.html", "x.js"], "/play/")).toEqual(["/play/", "/play/x.js"]);
  });

  it("is a worker that precaches all or nothing, answers from the cache first and leaves other origins and the API alone", () => {
    const source = workerSource(["/", "/assets/a.js"], "abc123");
    expect(source).toContain('const CACHE = "glimmerhorn-abc123"');
    expect(source).toContain('const PRECACHE = ["/","/assets/a.js"]');
    expect(source).toContain("cache.addAll");
    expect(source).toContain("ignoreVary: true");
    expect(source).toContain('url.pathname.startsWith("/api/")');
    expect(source).toContain("url.origin !== self.location.origin");
    expect(source).toContain("caches.delete");
    // Valid JavaScript.
    expect(() => new Function(source)).not.toThrow();
  });

  it("is written by a real build next to the page with every art file in it, and the page registers it", async () => {
    const root = join(import.meta.dirname, "..");
    const out = mkdtempSync(join(tmpdir(), "cc-offline-"));
    await build({
      root,
      logLevel: "silent",
      build: { outDir: out, emptyOutDir: true },
    });
    const worker = readFileSync(join(out, WORKER_FILE), "utf8");
    const urls = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(worker)?.[1] ?? "[]") as string[];
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(urls).toContain("/");
    expect(urls).toContain("/favicon.png");
    // The entry script, the key art and both atlases are all in the list.
    const entry = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
    expect(entry && urls.includes(entry)).toBe(true);
    for (const art of [
      "key-art",
      "atlas-arena",
      "atlas-meta",
      "backdrop-w1",
      "tile-w4",
      "isle-backdrop",
    ]) {
      expect(
        urls.some((url) => url.includes(art)),
        art,
      ).toBe(true);
    }
    expect(urls.some((url) => url.endsWith(".map"))).toBe(false);
    expect(urls).not.toContain(`/${WORKER_FILE}`);
    expect(worker).toMatch(/const CACHE = "glimmerhorn-[0-9a-f]{12}"/);
    expect(readFileSync(join(root, "src/main.tsx"), "utf8")).toContain("serviceWorker");
  }, 120_000);
});
