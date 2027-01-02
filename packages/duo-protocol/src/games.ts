export const phoneBoards = [
  "tic-tac-toe",
  "four-in-a-row",
  "super-tic-tac-toe",
  "reversi",
  "mancala",
  "dots-and-boxes",
  "bubble-nim",
] as const;
export function isPhoneBoard(game: string): game is (typeof phoneBoards)[number] {
  return phoneBoards.some((slug) => slug === game);
}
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
export const shared = [
  "court-hop",
  "spinner-bowl",
  "circuit-cars",
  "tank-duel",
  "shield-fleet",
  "crab-volley",
  "cop-and-robber",
  "rocket-barrage",
  "frog-flies",
  "beetle-ball",
  "crown-chase",
  "rag-kick",
  "cracking-ice",
  "flip-wrestle",
  "splat-race",
  "cheese-dash",
  "spike-grid",
  "car-clash",
  "brick-rally",
  "table-tennis",
  "bumper-arena",
  "pinball-duel",
  "star-catcher",
  "mini-soccer",
  "beach-ball",
  "hoops-duel",
  "blade-toss",
  "ice-waddle",
] as const;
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
  "gomoku",
] as const;
export const tables = [
  ...boards,
  "poker",
  "pair-flip",
  "fleet-hunt",
  "mystery-faces",
  "animal-quiz",
  "card-chase",
  "dominoes",
  "tint-twist",
  "truco",
  "rummy",
] as const;
export type TableGame = (typeof tables)[number];
export function isTable(value: unknown): value is TableGame {
  return tables.some((g) => g === value);
}
export const turnContests = [
  "crazy-eights",
  "ludo",
  "ten-pin-bowling",
  "dart-board",
  "dice-sheet",
] as const;
/** Room games without a seat whose turn it is. */
export const turnless = ["sketch-guess", "quiz-night", "housie", "impostor", "charades"] as const;
export function isTurnless(game: unknown): game is (typeof turnless)[number] {
  return turnless.some((g) => g === game);
}
/** People may join the room to watch while these are running. */
export function isOpen(game: unknown): boolean {
  return game !== "housie" && isTurnless(game);
}
export const minPlayers = (game: string) =>
  game === "sketch-guess" || game === "impostor" || game === "charades" ? 3 : 2;
export const contests = [...turnContests, ...turnless] as const;
export type ContestGame = (typeof contests)[number];
export function isContest(value: unknown): value is ContestGame {
  return contests.some((g) => g === value);
}
export function isRoomTable(value: unknown): value is TableGame | ContestGame {
  return isTable(value) || isContest(value);
}
