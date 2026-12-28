import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dir, "../..");
const GAME = process.argv[2];
const ALLOWED_GAMES = new Set(["lantern-loops", "lost-parcel-desk", "drop-fuse"]);
const PORT = 4179;

if (!GAME || !ALLOWED_GAMES.has(GAME)) throw new Error("Pass a supported Playables game id");

const PREFIX = `/__playables/${GAME}/`;
const SITE = join(ROOT, "node_modules", ".cache", "youtube-playables", GAME, "site");
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".otf": "font/otf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".wav": "audio/wav",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(request) {
    const pathname = new URL(request.url).pathname;
    if (!pathname.startsWith(PREFIX)) return new Response("Not found", { status: 404 });

    let relativePath: string;
    try {
      relativePath = decodeURIComponent(pathname.slice(PREFIX.length));
    } catch {
      return new Response("Invalid path", { status: 400 });
    }
    const segments = relativePath.split("/");
    if (segments.some((segment) => segment === "." || segment === ".."))
      return new Response("Invalid path", { status: 400 });
    const filePath = resolve(SITE, relativePath || "index.html");
    if (!filePath.startsWith(`${SITE}${sep}`)) return new Response("Invalid path", { status: 400 });

    try {
      const file = await readFile(filePath);
      return new Response(new Uint8Array(file), {
        headers: {
          "cache-control": "no-store",
          "content-type": CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  },
});

console.log(`Serving ${GAME} YouTube build at ${PREFIX}`);
