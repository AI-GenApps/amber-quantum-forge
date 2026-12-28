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
