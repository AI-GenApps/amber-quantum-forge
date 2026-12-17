/**
 * The six arcade games with a public privacy and support page. `name` is the working store name
 * (each game's `apps-games/<slug>/src/brand.ts` is the source of truth; keep them equal when the
 * owner confirms the names). Any other slug is a 404.
 */
export const ARCADE_LEGAL_GAMES = [
  { id: "tide-tiles", name: "Tide Tiles", bundleId: "app.w3dev.tidetiles" },
  { id: "hex-hive", name: "Hex Hive", bundleId: "app.w3dev.hexhive" },
  { id: "drop-fuse", name: "Drop & Fuse", bundleId: "app.w3dev.dropfuse" },
  { id: "merge-trails", name: "Merge Trails", bundleId: "app.w3dev.mergetrails" },
  { id: "element-forge", name: "Element Forge", bundleId: "app.w3dev.elementforge" },
  { id: "crowd-cannon", name: "Glimmerhorn", bundleId: "com.zyberstudio.games.glimmerhorn" },
] as const;

export type ArcadeLegalGame = (typeof ARCADE_LEGAL_GAMES)[number];

export const arcadeLegalGame = (id: string): ArcadeLegalGame | null =>
  ARCADE_LEGAL_GAMES.find((game) => game.id === id) ?? null;

export const ARCADE_LEGAL_UPDATED = "2026-12-13";
