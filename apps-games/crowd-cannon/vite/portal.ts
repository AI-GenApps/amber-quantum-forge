import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin, UserConfig } from "vite";
import { PORTALS, type PortalId } from "../../../scripts/portals/portals.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

/** Playgama reads this file next to `index.html`; `{}` means every Bridge setting stays at its default. */
export const PLAYGAMA_CONFIG_FILE = "playgama-bridge-config.json";

/** Puts the portal's SDK script first in `<head>`, loaded the plain way, before the game's module script. */
const sdkScript = (portal: PortalId): Plugin => ({
  name: `glimmerhorn-portal-sdk-${portal}`,
  transformIndexHtml: {
    order: "pre",
    handler(html) {
      const url = PORTALS[portal].sdkUrl;
      return url === null
        ? html
        : html.replace("<head>", `<head>\n    <script src="${url}"></script>`);
    },
  },
});

/** No text selection, magnifier or context menu on a long press: Playgama and CrazyGames both ask for it on mobile. */
const noSelection = (): Plugin => ({
  name: "glimmerhorn-portal-no-selection",
  transformIndexHtml: () => [
    {
      tag: "style",
      children: "body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}",
      injectTo: "head",
    },
  ],
});

const playgamaConfig = (): Plugin => ({
  name: "glimmerhorn-playgama-config",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: PLAYGAMA_CONFIG_FILE, source: "{}\n" });
  },
});

/**
 * What a portal build changes in the Vite config; the default build uses none of it.
 * - relative asset paths (`base: "./"`): portals serve the game from a CDN sub-path inside an iframe;
 * - no service worker (the offline plugin is simply not added);
 * - `VITE_*` variables are not exposed (`envPrefix`), so a backend URL or Firebase key in the shell
 *   environment cannot reach the bundle: portal builds are offline;
 * - the Firebase packages are replaced by an empty module, and `@capacitor/app` by a stub (its web
 *   plugin chunk reads `navigator.language`, which YouTube Playables rejects);
 * - `import.meta.env.PORTAL` names the portal, which picks the one adapter that is compiled in.
 */
export const portalViteConfig = (
  portal: PortalId,
): Pick<UserConfig, "base" | "envPrefix" | "define" | "resolve" | "plugins"> => {
  const stub = resolve(HERE, "empty.ts");
  const capacitorApp = resolve(HERE, "capacitor-app.ts");
  return {
    base: "./",
    envPrefix: "GLIMMERHORN_PORTAL_UNUSED_",
    define: { "import.meta.env.PORTAL": JSON.stringify(portal) },
    resolve: {
      alias: [
        { find: /^firebase(\/.*)?$/, replacement: stub },
        { find: "@capacitor-firebase/authentication", replacement: stub },
        { find: /^@capacitor\/app$/, replacement: capacitorApp },
      ],
    },
    plugins: [
      sdkScript(portal),
      noSelection(),
      ...(portal === "playgama" ? [playgamaConfig()] : []),
    ],
  };
};
