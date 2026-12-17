import { defineConfig } from "vite";
import { portalFromMode } from "../../scripts/portals/portals.ts";
import { offlinePlugin } from "./vite/offline.ts";
import { portalViteConfig } from "./vite/portal.ts";

export default defineConfig(({ mode }) => {
  // `vite build --mode portal-<name>` makes the web-portal build (Playgama, CrazyGames, itch.io, YouTube
  // Playables); see scripts/portals. Any other mode is the default build below.
  const portal = portalFromMode(mode);
  return {
    server: { host: true, port: 4036, strictPort: true },
    preview: { port: 4036, strictPort: true },
    build: { outDir: "dist", target: "es2022" },
    ...(portal
      ? portalViteConfig(portal)
      : {
          // The production build ships a service worker that caches every file for offline play.
          plugins: [offlinePlugin()],
        }),
  };
});
