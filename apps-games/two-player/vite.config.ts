import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "react/jsx-dev-runtime": "preact/jsx-dev-runtime",
      "react/jsx-runtime": "preact/jsx-runtime",
    },
  },
  server: { host: true, port: 4041, strictPort: true },
  preview: { port: 4041, strictPort: true },
  build: {
    outDir: "dist",
    rollupOptions: { input: ["index.html", "cast.html"] },
    target: "es2022",
    modulePreload: {
      resolveDependencies: (chunk, dependencies, { hostId }) =>
        hostId.startsWith("assets/catalog-") || chunk.startsWith("assets/start-")
          ? dependencies.filter((path) => !path.endsWith(".js"))
          : dependencies,
    },
  },
});
