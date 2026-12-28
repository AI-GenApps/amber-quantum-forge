import { defineConfig } from "vite";
import { playablesViteConfig } from "../../scripts/games/playables-vite.mjs";

export default defineConfig(({ mode }) => {
  return {
    ...playablesViteConfig(mode),
    server: { host: true, port: 4016, strictPort: true },
    preview: { port: 4016, strictPort: true },
    build: { outDir: "dist", target: "es2022" },
  };
});
