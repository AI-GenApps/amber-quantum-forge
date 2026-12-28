import { expect, test } from "bun:test";
import { planCoreCi, planGames, planWebGames } from "./ci-affected";
import { affectedWorkspaces, buildWorkspaceGraph } from "./ci-graph";

const graph = buildWorkspaceGraph();

test("workspace graph resolves reverse dependencies across monorepo", () => {
  const fromKit = affectedWorkspaces(["apps-games/web-kit/src/index.ts"], graph);
  expect(fromKit.has("@web-games/kit")).toBe(true);
  expect(fromKit.has("@web-games/two-player")).toBe(true);
  expect(fromKit.has("@web-games/two-player-core")).toBe(true);

  const fromTwoPlayerOnly = affectedWorkspaces(["apps-games/two-player/src/app.tsx"], graph);
  expect(fromTwoPlayerOnly.has("@web-games/two-player")).toBe(true);
  expect(fromTwoPlayerOnly.has("@web-games/two-player-core")).toBe(false);
  expect(fromTwoPlayerOnly.has("@web-games/chess")).toBe(false);
});

test("web-games plan isolates two-player UI edits from unrelated Postgres and core shard jobs", () => {
  const plan = planWebGames(["apps-games/two-player/src/themes/pop.ts"], graph);
  expect(plan.fallback).toBe(false);
  expect(plan.quality).toBe(true);
  expect(plan.quality_packages).toEqual(["@web-games/two-player"]);
  expect(plan.quality_test_packages).toEqual(["@web-games/two-player"]);
  expect(plan.two_player_core).toBe(false);
  expect(plan.chess_api).toBe(false);
  expect(plan.arcade_api).toBe(false);
  expect(plan.solitaire_api).toBe(false);
});

test("web-games plan enables two_player_core shards and dependent apps when two-player-core changes", () => {
  const plan = planWebGames(
    ["apps-games/two-player-core/src/games/33-tic-tac-toe/index.ts"],
    graph,
  );
  expect(plan.fallback).toBe(false);
  expect(plan.two_player_core).toBe(true);
  expect(plan.quality).toBe(true);
  expect(plan.quality_packages).toContain("@web-games/two-player-core");
  expect(plan.quality_packages).toContain("@web-games/two-player");
  expect(plan.quality_test_packages).not.toContain("@web-games/two-player-core");
  expect(plan.quality_test_packages).toContain("@web-games/two-player");
  expect(plan.chess_api).toBe(false);
  expect(plan.arcade_api).toBe(false);
  expect(plan.solitaire_api).toBe(false);
});

test("web-games plan enables only the matching Postgres API job for chess, arcade, or solitaire", () => {
  const chess = planWebGames(["packages/api/src/games/chess/routes.ts"], graph);
  expect(chess.chess_api).toBe(true);
  expect(chess.arcade_api).toBe(false);
  expect(chess.solitaire_api).toBe(false);

  const arcade = planWebGames(["apps-games/tide-tiles-core/src/index.ts"], graph);
  expect(arcade.arcade_api).toBe(true);
  expect(arcade.chess_api).toBe(false);
  expect(arcade.solitaire_api).toBe(false);

  const solitaire = planWebGames(["packages/api/src/games/solitaire/routes.ts"], graph);
  expect(solitaire.solitaire_api).toBe(true);
  expect(solitaire.chess_api).toBe(false);
  expect(solitaire.arcade_api).toBe(false);
});

test("web-games plan falls back to full suite on root config or workflow edits", () => {
  const plan = planWebGames([".github/workflows/web-games-ci.yml"], graph);
  expect(plan.fallback).toBe(true);
  expect(plan.two_player_core).toBe(true);
  expect(plan.chess_api).toBe(true);
  expect(plan.arcade_api).toBe(true);
  expect(plan.solitaire_api).toBe(true);
});

test("games-ci plan runs only knip when only knip.json changes", () => {
  const plan = planGames(["knip.json"]);
  expect(plan.fallback).toBe(false);
  expect(plan.knip).toBe(true);
  expect(plan.dart).toBe(false);
  expect(plan.quality).toBe(false);
  expect(plan.merge_relay_backend).toBe(false);
  expect(plan.ludo_firestore_rules).toBe(false);
  expect(plan.ludo_google_services).toBe(false);
  expect(plan.generator).toBe(false);
});

test("games-ci plan scopes ludo firebase and android checks to relevant paths", () => {
  const rulesOnly = planGames(["apps-native/games/ludo/firebase/firestore.rules"]);
  expect(rulesOnly.ludo_firestore_rules).toBe(true);
  expect(rulesOnly.ludo_google_services).toBe(true);
  expect(rulesOnly.merge_relay_backend).toBe(false);
  expect(rulesOnly.generator).toBe(false);

  const webOnly = planGames(["apps/web/app/page.tsx"]);
  expect(webOnly.merge_relay_backend).toBe(true);
  expect(webOnly.dart).toBe(false);
  expect(webOnly.ludo_firestore_rules).toBe(false);
  expect(webOnly.ludo_google_services).toBe(false);
});

test("core CI plan scopes tests and turbo filters to affected packages", () => {
  const duoOnly = planCoreCi(["apps/duo-worker/src/index.ts"], graph);
  expect(duoOnly.fallback).toBe(false);
  expect(duoOnly.run_test).toBe(false);
  expect(duoOnly.test_api).toBe(false);
  expect(duoOnly.test_match_core).toBe(false);
  expect(duoOnly.test_relay).toBe(false);
  expect(duoOnly.run_typecheck).toBe(true);
  expect(duoOnly.packages).toEqual(["@repo/duo-worker"]);

  const matchCore = planCoreCi(["packages/match-core/src/index.ts"], graph);
  expect(matchCore.test_match_core).toBe(true);
  expect(matchCore.test_api).toBe(true);
  expect(matchCore.test_relay).toBe(true);
});
