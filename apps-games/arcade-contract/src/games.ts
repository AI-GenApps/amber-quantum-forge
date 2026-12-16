/** The six arcade games: slug (API path segment, `GAME_ID` of each core) and bundle id. */
export const ARCADE_GAMES = [
  { id: "tide-tiles", bundleId: "app.w3dev.tidetiles" },
  { id: "hex-hive", bundleId: "app.w3dev.hexhive" },
  { id: "drop-fuse", bundleId: "app.w3dev.dropfuse" },
  { id: "merge-trails", bundleId: "app.w3dev.mergetrails" },
  { id: "element-forge", bundleId: "app.w3dev.elementforge" },
  { id: "crowd-cannon", bundleId: "com.zyberstudio.games.glimmerhorn" },
] as const;

export type ArcadeGameId = (typeof ARCADE_GAMES)[number]["id"];

export const isArcadeGameId = (value: unknown): value is ArcadeGameId =>
  ARCADE_GAMES.some((game) => game.id === value);
