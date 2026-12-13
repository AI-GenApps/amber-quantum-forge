import { defineConfig } from "vite";

export default defineConfig({
  server: { host: true, port: 4018, strictPort: true },
  preview: { port: 4018, strictPort: true },
  build: { outDir: "dist", target: "es2022" },
  // The stuck-prompt solver runs in a module worker.
  worker: { format: "es" },
});
