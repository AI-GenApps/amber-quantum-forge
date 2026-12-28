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
export const tables = [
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
