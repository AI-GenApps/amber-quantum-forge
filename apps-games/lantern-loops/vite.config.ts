import { defineConfig } from "vite";
import { playablesViteConfig } from "../../scripts/games/playables-vite.mjs";
import { playgamaViteConfig } from "../../scripts/games/playgama-vite.mjs";

export default defineConfig(({ mode }) => {
  // "youtube" builds for YouTube Playables, "playgama" for the Playgama Bridge, anything else for the web
  const host = mode === "youtube" ? playablesViteConfig(mode) : playgamaViteConfig(mode);
  return {
    base: host.base,
    ...(host.envPrefix ? { envPrefix: host.envPrefix } : {}),
    plugins: host.plugins,
    server: { host: true, port: 4011, strictPort: true },
    preview: { port: 4011, strictPort: true },
    build: { outDir: "dist", target: "es2022" },
  };
});
