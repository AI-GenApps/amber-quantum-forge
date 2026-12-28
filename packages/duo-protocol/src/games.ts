export const pilots = [
  "tic-tac-toe",
  "palm-slap",
  "air-hockey",
  "bubble-nim",
  "reversi",
  "four-in-a-row",
  "super-tic-tac-toe",
  "mancala",
  "dots-and-boxes",
] as const;
export const alternating = [
  "snow-fight",
  "putt-shot",
  "cup-toss",
  "bullseye-bow",
  "critter-stack",
  "dart-board",
  "cannon-duel",
  "flick-soccer",
  "pool-8",
  "bamboo-slice",
  "bag-toss",
  "sling-puck",
  "mini-golf",
  "ten-pin-bowling",
  "carrom",
  "wobble-stack",
  "power-kick-golf",
] as const;
export const concealed = [
  "rock-paper-scissors",
  "spot-kicks",
  "hammer-strike",
  "topping-memory",
] as const;
export const parallel = [
  "track-racers",
  "flip-runner",
  "mole-pop",
  "fish-dash",
  "timber-tap",
  "block-hop",
  "cab-dash",
  "wheelie",
  "reel-race",
  "castle-smash",
  "spike-flap",
  "flow-hoops",
  "hoop-flap",
  "road-dodge",
  "stampede",
  "beat-match",
] as const;
export const timing = [
  "shape-snap",
  "tri-match",
  "common-symbol",
  "quick-shot",
  "knife-toss",
  "tug-of-war",
  "sushi-snatch",
  "gem-snatch",
  "bow-rush",
  "quick-math",
  "gobble-gators",
  "sumo-tap",
  "hot-potato",
  "cash-grab",
  "fruit-slash",
] as const;
export const shared = [] as const;
export const pairGames = [
  ...pilots,
  ...alternating,
  ...concealed,
  ...parallel,
  ...timing,
  ...shared,
] as const;
export type PairGame = (typeof pairGames)[number];
export function isPilot(value: unknown): value is (typeof pilots)[number] {
  return pilots.some((g) => g === value);
}
export function isPairGame(value: unknown): value is PairGame {
  return pairGames.some((g) => g === value);
}
export const boards = [
  "wall-dash",
  "dice-sheet",
  "backgammon",
  "checkers",
  "dot-bloom",
  "chess",
  "dice-sheet-2",
  "shut-the-box",
] as const;
export const tables = [
  ...boards,
  "poker",
  "pair-flip",
  "fleet-hunt",
  "mystery-faces",
  "animal-quiz",
  "card-chase",
] as const;
export type TableGame = (typeof tables)[number];
export function isTable(value: unknown): value is TableGame {
  return tables.some((g) => g === value);
}
