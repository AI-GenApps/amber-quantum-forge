import {
  BISHOP,
  BLACK,
  type Color,
  KING,
  KNIGHT,
  opposite,
  PAWN,
  type Position,
  QUEEN,
  ROOK,
  type Square,
  WHITE,
} from "./types";

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
];

const KNIGHT_DELTAS: readonly (readonly [number, number])[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];

const inside = (file: number, rank: number): boolean =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8;

const buildTargets = (deltas: readonly (readonly [number, number])[]): number[][] => {
  const table: number[][] = [];
  for (let square = 0; square < 64; square++) {
    const targets: number[] = [];
    for (const [df, dr] of deltas) {
      const file = (square & 7) + df;
      const rank = (square >> 3) + dr;
      if (inside(file, rank)) targets.push(rank * 8 + file);
    }
    table.push(targets);
  }
  return table;
};

const buildRays = (): number[][] => {
  const table: number[][] = [];
  for (let square = 0; square < 64; square++) {
    for (const [df, dr] of DIRECTIONS) {
      const ray: number[] = [];
      let file = (square & 7) + df;
      let rank = (square >> 3) + dr;
      while (inside(file, rank)) {
        ray.push(rank * 8 + file);
        file += df;
        rank += dr;
      }
      table.push(ray);
    }
  }
  return table;
};

export const KNIGHT_TARGETS = buildTargets(KNIGHT_DELTAS);
export const KING_TARGETS = buildTargets(DIRECTIONS);
export const RAYS = buildRays();
export const PAWN_ATTACKS: readonly (readonly number[][])[] = [
  buildTargets([
    [-1, 1],
    [1, 1],
  ]),
  buildTargets([
    [-1, -1],
    [1, -1],
  ]),
];

export const ray = (square: Square, direction: number): readonly number[] =>
  RAYS[square * 8 + direction] ?? [];

export const isSquareAttacked = (board: Uint8Array, square: Square, by: Color): boolean => {
  const shift = by << 3;
  const pawn = PAWN | shift;
  for (const source of PAWN_ATTACKS[opposite(by)]?.[square] ?? []) {
    if (board[source] === pawn) return true;
  }
  const knight = KNIGHT | shift;
  for (const source of KNIGHT_TARGETS[square] ?? []) {
    if (board[source] === knight) return true;
  }
  const king = KING | shift;
  for (const source of KING_TARGETS[square] ?? []) {
    if (board[source] === king) return true;
  }
  const queen = QUEEN | shift;
  const rook = ROOK | shift;
  const bishop = BISHOP | shift;
  for (let direction = 0; direction < 8; direction++) {
    const slider = direction & 1 ? bishop : rook;
    for (const source of ray(square, direction)) {
      const piece = board[source] ?? 0;
      if (piece === 0) continue;
      if (piece === slider || piece === queen) return true;
      break;
    }
  }
  return false;
};

export const isCheck = (position: Position): boolean =>
  isSquareAttacked(
    position.board,
    position.kings[position.turn] ?? 0,
    position.turn === WHITE ? BLACK : WHITE,
  );
