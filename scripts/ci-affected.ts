import {
  affectedWorkspaces,
  buildWorkspaceGraph,
  matchesAny,
  ROOT,
  readChangedFiles,
  uniqueSorted,
  type WorkspaceGraph,
} from "./ci-graph";

export type WorkflowKind = "ci" | "web-games" | "games";

export interface WebGamesPlan {
  readonly fallback: boolean;
  readonly quality: boolean;
  readonly quality_packages: readonly string[];
  readonly quality_test_packages: readonly string[];
  readonly two_player_core: boolean;
  readonly chess_api: boolean;
  readonly arcade_api: boolean;
  readonly solitaire_api: boolean;
}

export interface GamesPlan {
  readonly fallback: boolean;
  readonly dart: boolean;
  readonly quality: boolean;
  readonly merge_relay_backend: boolean;
  readonly ludo_firestore_rules: boolean;
  readonly ludo_google_services: boolean;
  readonly generator: boolean;
  readonly knip: boolean;
}

export interface CoreCiPlan {
  readonly fallback: boolean;
  readonly run_typecheck: boolean;
  readonly packages: readonly string[];
  readonly run_test: boolean;
  readonly test_api: boolean;
  readonly test_match_core: boolean;
  readonly test_relay: boolean;
  readonly run_build: boolean;
}

const GLOBAL_ROOT_FILES = new Set([
  "package.json",
  "bun.lock",
  "turbo.json",
  "tsconfig.json",
  "tsconfig.base.json",
]);

const ARCADE_CORES = [
  "@web-games/tide-tiles-core",
  "@web-games/hex-hive-core",
  "@web-games/drop-fuse-core",
  "@web-games/merge-trails-core",
  "@web-games/element-forge-core",
  "@web-games/crowd-cannon-core",
];

export function planWebGames(
  changed: readonly string[],
  graph: WorkspaceGraph,
  forceFallback = false,
): WebGamesPlan {
  const fallback =
    forceFallback ||
    changed.some((p) => GLOBAL_ROOT_FILES.has(p) || p === ".github/workflows/web-games-ci.yml");
  if (fallback) {
    return {
      fallback: true,
      quality: true,
      quality_packages: ["@web-games/*"],
      quality_test_packages: ["@web-games/*", "!@web-games/two-player-core"],
      two_player_core: true,
      chess_api: true,
      arcade_api: true,
      solitaire_api: true,
    };
  }
  const affected = affectedWorkspaces(changed, graph);
  const webGamesPkgs = uniqueSorted([...affected].filter((name) => name.startsWith("@web-games/")));
  const testPkgs = webGamesPkgs.filter((name) => name !== "@web-games/two-player-core");
  const hasSharedDb = matchesAny(changed, [
    "packages/db/src/schema.ts",
    "packages/db/migrations/",
    "packages/api/test/",
  ]);
  const chessApi =
    hasSharedDb ||
    affected.has("@web-games/chess-core") ||
    affected.has("@web-games/chess-engine") ||
    affected.has("@repo/match-core") ||
    affected.has("@repo/relay") ||
    matchesAny(changed, [
      "apps-games/chess/",
      "packages/api/src/games/chess/",
      "packages/api/src/games/match/",
      "packages/api/src/games/ludo/",
      "packages/db/src/schema-chess.ts",
      "packages/db/scripts/",
      "apps/web/app/api/chess/",
    ]);
  const arcadeApi =
    hasSharedDb ||
    affected.has("@web-games/arcade-contract") ||
    affected.has("@web-games/arcade-online") ||
    ARCADE_CORES.some((pkg) => affected.has(pkg)) ||
    matchesAny(changed, [
      "packages/api/src/games/arcade/",
      "packages/db/src/schema-arcade.ts",
      "apps/web/app/arcade/",
    ]);
  const solitaireApi =
    hasSharedDb ||
    affected.has("@web-games/solitaire-core") ||
    matchesAny(changed, [
      "apps-games/solitaire/",
      "packages/api/src/games/solitaire/",
      "packages/db/src/schema-solitaire.ts",
    ]);
  return {
    fallback: false,
    quality: webGamesPkgs.length > 0,
    quality_packages: webGamesPkgs,
    quality_test_packages: testPkgs,
    two_player_core: affected.has("@web-games/two-player-core"),
    chess_api: chessApi,
    arcade_api: arcadeApi,
    solitaire_api: solitaireApi,
  };
}

export function planGames(changed: readonly string[], forceFallback = false): GamesPlan {
  const fallback =
    forceFallback ||
    changed.some(
      (p) =>
        GLOBAL_ROOT_FILES.has(p) ||
        p === ".github/workflows/games-ci.yml" ||
        p === ".github/workflows/games-build.yml",
    );
  if (fallback) {
    return {
      fallback: true,
      dart: true,
      quality: true,
      merge_relay_backend: true,
      ludo_firestore_rules: true,
      ludo_google_services: true,
      generator: true,
      knip: true,
    };
  }
  const flutterCore = matchesAny(changed, [
    "apps-native/games/",
    "scripts/games/",
    "scripts/codegen/",
    "scripts/codegen-dart.ts",
    "scripts/codegen-swift.ts",
  ]);
  return {
    fallback: false,
    dart: flutterCore,
    quality: flutterCore,
    merge_relay_backend: matchesAny(changed, [
      "apps/web/",
      "packages/api/",
      "packages/db/",
      "apps-native/games/merge_relay/",
      "scripts/games/qa.ts",
    ]),
    ludo_firestore_rules: matchesAny(changed, ["apps-native/games/ludo/firebase/"]),
    ludo_google_services: matchesAny(changed, [
      "apps-native/games/ludo/",
      "apps-native/games/packages/platform_core/",
      "apps-native/games/packages/ludo_rules/",
      "scripts/games/",
    ]),
    generator: matchesAny(changed, [
      "apps-native/games/packages/platform_core/",
      "scripts/games/generate",
      "scripts/games/cli.ts",
      "apps-native/games/pubspec.yaml",
      "apps-native/games/pubspec.lock",
      "apps-native/games/toolchain.json",
    ]),
    knip: true,
  };
}

export function planCoreCi(
  changed: readonly string[],
  graph: WorkspaceGraph,
  forceFallback = false,
): CoreCiPlan {
  const fallback =
    forceFallback ||
    changed.some(
      (p) =>
        GLOBAL_ROOT_FILES.has(p) ||
        p === "biome.json" ||
        p === ".github/workflows/ci.yml" ||
        p.startsWith("packages/typescript-config/"),
    );
  if (fallback) {
    return {
      fallback: true,
      run_typecheck: true,
      packages: [],
      run_test: true,
      test_api: true,
      test_match_core: true,
      test_relay: true,
      run_build: true,
    };
  }
  const affected = affectedWorkspaces(changed, graph);
  const pkgs = uniqueSorted(affected);
  const testApi = affected.has("@repo/api");
  const testMatchCore = affected.has("@repo/match-core");
  const testRelay = affected.has("@repo/relay");
  return {
    fallback: false,
    run_typecheck: pkgs.length > 0,
    packages: pkgs,
    run_test: testApi || testMatchCore || testRelay,
    test_api: testApi,
    test_match_core: testMatchCore,
    test_relay: testRelay,
    run_build: pkgs.length > 0,
  };
}

function flagValue(args: readonly string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const workflow = (flagValue(args, "--workflow") ?? "ci") as WorkflowKind;
  const base = flagValue(args, "--base") ?? "";
  const { files, fallback } = readChangedFiles(base);
  const graph = buildWorkspaceGraph(ROOT);
  const result =
    workflow === "web-games"
      ? planWebGames(files, graph, fallback)
      : workflow === "games"
        ? planGames(files, fallback)
        : planCoreCi(files, graph, fallback);
  console.log(JSON.stringify(result));
}
