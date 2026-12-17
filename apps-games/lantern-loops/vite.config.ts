import { defineConfig } from "vite";
import { playgamaViteConfig } from "../../scripts/games/playgama-vite.mjs";

export default defineConfig(({ mode }) => {
  const playgama = playgamaViteConfig(mode);
  return {
    base: playgama.base,
    ...(playgama.envPrefix ? { envPrefix: playgama.envPrefix } : {}),
    plugins: playgama.plugins,
    server: { host: true, port: 4011, strictPort: true },
    preview: { port: 4011, strictPort: true },
    build: { outDir: "dist", target: "es2022" },
  };
});
