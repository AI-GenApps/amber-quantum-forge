import { defineConfig } from "vite";
import { offlinePlugin } from "./vite/offline.ts";

export default defineConfig({
  server: { host: true, port: 4036, strictPort: true },
  preview: { port: 4036, strictPort: true },
  build: { outDir: "dist", target: "es2022" },
  // The production build ships a service worker that caches every file for offline play.
  plugins: [offlinePlugin()],
});
