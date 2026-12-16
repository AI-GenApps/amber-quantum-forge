import { defineConfig } from "vite";

export default defineConfig({
  server: { host: true, port: 4041, strictPort: true },
  preview: { port: 4041, strictPort: true },
  build: { outDir: "dist", target: "es2022" },
});
