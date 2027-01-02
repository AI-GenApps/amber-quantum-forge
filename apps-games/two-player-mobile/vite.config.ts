import { readdirSync, readFileSync } from "node:fs";
import { pairGames, tables } from "@repo/duo-protocol/games";
import { defineConfig } from "vite";

const release: typeof import("./release.json") = JSON.parse(
  readFileSync(new URL("./release.json", import.meta.url), "utf8"),
);

export default defineConfig(({ mode }) => {
  if (
    mode !== "offline" &&
    mode !== "staging" &&
    mode !== "production" &&
    mode !== "test" &&
    mode !== "development"
  )
    throw Error("Unknown mobile environment");
  const origin = mode === "staging" || mode === "production" ? release[mode] : "";
  if (
    origin &&
    (!origin.startsWith("https://") ||
      new URL(origin).origin !== origin ||
      new Set([release.staging, release.production, release.legacy]).size !== 3)
  )
    throw Error("Invalid room origin");
  const games = readdirSync(new URL("../two-player-shared/src/games/", import.meta.url))
    .filter((f) => /^\d+-/.test(f))
    .map((f) => f.replace(/^\d+-/, ""))
    .filter(
      (g) =>
        !release.excluded.includes(g) &&
        ((g !== "sketch-guess" &&
          g !== "quiz-night" &&
          g !== "crazy-eights" &&
          g !== "housie" &&
          g !== "ludo" &&
          g !== "impostor" &&
          g !== "charades") ||
          !!origin),
    )
    .sort();
  const quick = origin ? [...pairGames] : [];
  const group = origin
    ? [
        ...quick,
        ...tables,
        "sketch-guess",
        "quiz-night",
        "crazy-eights",
        "housie",
        "ludo",
        "impostor",
        "charades",
        "snakes-ladders",
      ].filter((g) => games.includes(g))
    : [];
  if (
    games.length !== (origin ? 114 : 107) ||
    new Set(games).size !== (origin ? 114 : 107) ||
    release.excluded.join() !== "poker" ||
    quick.some((g) => !games.includes(g))
  )
    throw Error("Review mobile catalog");
  return {
    build: { target: "es2022" },
    resolve: { dedupe: ["preact"] },
    define: {
      "import.meta.env.VITE_DUO_ORIGIN": JSON.stringify(origin),
      "import.meta.env.VITE_DUO_ALIAS": JSON.stringify(mode === "production" ? release.legacy : ""),
      "import.meta.env.VITE_DUO_OTHER": JSON.stringify(
        mode === "production"
          ? release.staging
          : mode === "staging"
            ? [release.production, release.legacy].join(",")
            : "",
      ),
      "import.meta.env.VITE_DUO_MOBILE": JSON.stringify(String(mode !== "test")),
      "import.meta.env.VITE_DUO_GAMES": JSON.stringify(quick.join(",")),
      "import.meta.env.VITE_DUO_THEMES": '"false"',
      "import.meta.env.VITE_DUO_PARTY": JSON.stringify(String(!!origin)),
    },
    plugins: [
      {
        name: "mobile-release",
        enforce: "pre",
        transform(code, id) {
          if (mode === "test") return;
          if (id.endsWith("/shell/thumbnails.ts"))
            return code.replace(
              '"../assets/thumbs/*.{webp,svg}"',
              origin
                ? '["../assets/thumbs/*.{webp,svg}","!../assets/thumbs/poker.webp"]'
                : '["../assets/thumbs/*.webp","!../assets/thumbs/poker.webp"]',
            );
          if (/\/i18n\/(es|pt)\.ts$/.test(id))
            return code.replace(/"(\.\.\/\*\*\/\*\.\w+\.ts)"/, '["$1","!../games/116-poker/**"]');
          // Poker is not in the phone apps, so neither is its artwork.
          if (/\/themes\/(gallery\.tsx|\w+Assets\.ts)$/.test(id))
            return code.replace(/"(\.\.\/games\/\*\/[^"]+)"/, '["$1","!../games/116-poker/**"]');
          if (id.endsWith("/online/posthog.ts")) return "export function capture(){}";
        },
        generateBundle(_, bundle) {
          for (const id of this.getModuleIds())
            if (/\/duo-worker\/src\/(questions\.generated|[\w-]+-words)/.test(id))
              throw Error("Worker questions in mobile bundle");
          const modules = Object.values(bundle).flatMap((f) =>
            f.type === "chunk" ? Object.keys(f.modules) : [],
          );
          const gameModules = new Set(
            modules.flatMap(
              (id) => id.match(/\/games\/\d+-([\w-]+)\/index\.tsx?$/)?.slice(1) ?? [],
            ),
          );
          const missing = games.filter(
            (g) =>
              g !== "sketch-guess" &&
              g !== "quiz-night" &&
              g !== "crazy-eights" &&
              g !== "housie" &&
              g !== "ludo" &&
              g !== "impostor" &&
              g !== "charades" &&
              !gameModules.has(g),
          );
          if (
            missing.length ||
            modules.some((id) => id.includes("/116-poker/") || id.includes("posthog-js"))
          )
            throw Error("Check mobile modules " + missing.join());
          this.emitFile({
            type: "asset",
            fileName: "mobile.json",
            source: JSON.stringify({
              version: release.version,
              build: release.build,
              mode,
              origin,
              games,
              quick,
              group,
            }),
          });
        },
      },
    ],
  };
});
