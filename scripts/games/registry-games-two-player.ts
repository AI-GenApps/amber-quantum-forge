import {
  capabilities,
  type GameRegistration,
  identity,
  internalSource,
  namespaces,
  noPermissions,
  scaffoldReadiness,
  supportedEnvironments,
} from "./registry-types";

export const TWO_PLAYER_REGISTRATION: GameRegistration = {
  id: "two_player",
  canonicalName: "Duo Arcade (working title)",
  publicTitle: "Duo Arcade (working title)",
  subtitle: "103 two-player games, split screen or against a bot",
  engine: "web",
  lifecycle: "concept",
  paths: {
    app: "apps-games/two-player",
    rulesPackage: "apps-games/two-player-core",
  },
  source: internalSource(
    ".agents/games/two-player-pack",
    ".agents/games/two-player-pack/README.md",
    ".agents/games/two-player-pack/plan.md",
    "tasks/epics/30-two-player-pack/STATUS.md",
    {
      index: ".agents/games/two-player-pack/README.md",
      prd: ".agents/games/two-player-pack/plan.md",
      validation: "tasks/epics/30-two-player-pack/STATUS.md",
    },
  ),
  platforms: ["android", "ios"],
  environments: supportedEnvironments,
  rendering: "dom",
  capabilities: capabilities(["game_loop"]),
  permissions: noPermissions,
  readiness: scaffoldReadiness,
  identity: identity("twoplayer"),
  namespaces: namespaces("two_player"),
  release: {
    version: "0.1.0",
    buildNumber: 1,
    storeProductIds: { ios: null, android: null },
    publisher: null,
    domains: [],
  },
};
