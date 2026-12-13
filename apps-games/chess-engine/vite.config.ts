import { resolve } from "node:path";
import { defineConfig } from "vite";

// `bun run build` bundles the engine library and the standalone worker (dist/worker.js) so the
// worker entry is proven to build with Vite. Apps normally import the source through the
// workspace instead: `@web-games/chess-engine/worker?worker`.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    lib: {
      entry: {
        index: resolve(__dirname, "src/index.ts"),
        worker: resolve(__dirname, "src/worker.ts"),
      },
      formats: ["es"],
    },
  },
});
