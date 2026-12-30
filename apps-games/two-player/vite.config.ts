import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    {
      name: "exclude-worker-questions",
      generateBundle() {
        for (const id of this.getModuleIds())
          if (
            id.includes("/duo-worker/src/questions.generated.json") ||
            id.includes("/duo-worker/src/sketch-words")
          )
            throw Error("Worker questions in web bundle");
      },
    },
  ],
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
      resolveDependencies: (chunk, dependencies, { hostId }) =>
        hostId.startsWith("assets/catalog-") || chunk.startsWith("assets/start-")
          ? dependencies.filter((path) => !path.endsWith(".js"))
          : dependencies,
    },
  },
});
