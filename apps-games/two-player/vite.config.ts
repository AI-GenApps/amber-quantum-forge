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
    target: "es2022",
    modulePreload: {
      resolveDependencies: (_, dependencies, { hostId }) =>
        hostId.startsWith("assets/catalog-")
          ? dependencies.filter((path) => !path.endsWith(".js"))
          : dependencies,
    },
  },
});
