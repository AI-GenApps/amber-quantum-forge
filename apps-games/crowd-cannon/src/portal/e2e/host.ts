import { createReadStream, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize, sep } from "node:path";

const TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
};

const listen = (server: Server): Promise<number> =>
  new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
  });

/** The game files from an unpacked ZIP, served the way a portal's CDN serves them: from a sub-path. */
const startCdn = (root: string, prefix: string): Promise<{ server: Server; port: number }> => {
  const server = createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? "/").split("?", 1)[0] ?? "/");
    const target = path.startsWith(prefix) ? normalize(join(root, path.slice(prefix.length))) : "";
    const inside = target === root || target.startsWith(root + sep);
    const file = inside && target !== root ? target : "";
    let ok = false;
    try {
      ok = file !== "" && statSync(file).isFile();
    } catch {
      ok = false;
    }
    if (!ok) {
      response.writeHead(404).end("not found");
      return;
    }
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      // The page and the files are on different origins, as on a real portal: module scripts need CORS.
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    });
    createReadStream(file).pipe(response);
  });
  return listen(server).then((port) => ({ server, port }));
};

export interface Embed {
  /** The embedding page, on its own origin. */
  readonly pageUrl: string;
  /** Every origin the game may legitimately talk to: the page and the CDN. */
  readonly origins: readonly string[];
  readonly close: () => Promise<void>;
}

/**
 * Two servers on two origins: a host page with the game in an `<iframe>` (`sandbox` without
 * `allow-same-origin` blocks `localStorage`, as some portals do) and a CDN serving the unpacked ZIP
 * under `/games/glimmerhorn/<portal>/`.
 */
export const startEmbed = async (
  siteRoot: string,
  portal: string,
  options: { blockStorage: boolean },
): Promise<Embed> => {
  const prefix = `/games/glimmerhorn/${portal}/`;
  const cdn = await startCdn(siteRoot, prefix);
  const cdnOrigin = `http://127.0.0.1:${cdn.port}`;
  const sandbox = options.blockStorage
    ? ' sandbox="allow-scripts allow-pointer-lock allow-forms"'
    : "";
  const page = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(`<!doctype html><meta charset="utf-8"><title>portal host</title>
<style>html,body{margin:0;height:100%;background:#222}iframe{border:0;width:100%;height:100%}</style>
<iframe id="game" src="${cdnOrigin}${prefix}index.html" allow="autoplay; fullscreen"${sandbox}></iframe>
<script>
window.__log = [];
addEventListener("message", (event) => { if (event.data && event.data.portalLog) window.__log.push(event.data.portalLog); });
</script>`);
  });
  const pagePort = await listen(page);
  return {
    pageUrl: `http://127.0.0.1:${pagePort}/`,
    origins: [`http://127.0.0.1:${pagePort}`, cdnOrigin],
    close: () =>
      new Promise((resolve) => {
        page.close(() => cdn.server.close(() => resolve()));
        page.closeAllConnections();
        cdn.server.closeAllConnections();
      }),
  };
};
