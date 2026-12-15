import { defineConfig } from "vite";
import { playablesViteConfig } from "../../scripts/games/playables-vite.mjs";

export default defineConfig(({ mode }) => {
  return {
    ...playablesViteConfig(mode),
    server: { host: true, port: 4033, strictPort: true },
    preview: { port: 4033, strictPort: true },
    build: { outDir: "dist", target: "es2022" },
  };
});
