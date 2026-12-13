import { parseFen, toFen } from "./fen";
import { mulberry32, nextInt, type Rng } from "./rng";

export const CHESS960_COUNT = 960;
export const CHESS960_STANDARD_INDEX = 518;

const KNIGHT_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 4],
  [3, 4],
];

const LIGHT_FILES = [1, 3, 5, 7];
const DARK_FILES = [0, 2, 4, 6];

const takeEmpty = (row: string[], nth: number): number => {
  let seen = -1;
  for (let file = 0; file < 8; file++) {
    if (row[file] === "") seen++;
    if (seen === nth) return file;
  }
  throw new RangeError("no empty square left");
};

export const chess960Layout = (index: number): string => {
  if (!Number.isInteger(index) || index < 0 || index >= CHESS960_COUNT) {
    throw new RangeError(`Chess960 index must be 0..${CHESS960_COUNT - 1}`);
  }
  const row: string[] = new Array(8).fill("");
  let rest = index;
  row[LIGHT_FILES[rest % 4] ?? 1] = "B";
  rest = Math.floor(rest / 4);
  row[DARK_FILES[rest % 4] ?? 0] = "B";
  rest = Math.floor(rest / 4);
  row[takeEmpty(row, rest % 6)] = "Q";
  rest = Math.floor(rest / 6);
  const [first = 0, second = 1] = KNIGHT_PAIRS[rest] ?? [];
  const firstFile = takeEmpty(row, first);
  row[firstFile] = "N";
  row[takeEmpty(row, second - 1)] = "N";
  for (const letter of ["R", "K", "R"]) row[takeEmpty(row, 0)] = letter;
  return row.join("");
};

const buildIndex = (): Map<string, number> => {
  const map = new Map<string, number>();
  for (let index = 0; index < CHESS960_COUNT; index++) map.set(chess960Layout(index), index);
  return map;
};

let layoutIndex: Map<string, number> | null = null;

export const chess960IndexOf = (layout: string): number => {
  layoutIndex ??= buildIndex();
  return layoutIndex.get(layout.toUpperCase()) ?? -1;
};

export const chess960Fen = (index: number): string => {
  const layout = chess960Layout(index);
  const fen = `${layout.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${layout} w KQkq - 0 1`;
  const parsed = parseFen(fen);
  if (!parsed.ok) throw new Error(`Chess960 layout ${layout} is invalid: ${parsed.error.message}`);
  return toFen(parsed.position);
};

export const randomChess960Index = (rng: Rng): number => nextInt(rng, CHESS960_COUNT);

export const seededChess960Index = (seed: number): number => randomChess960Index(mulberry32(seed));
