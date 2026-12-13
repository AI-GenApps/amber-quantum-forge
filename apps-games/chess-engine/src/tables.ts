import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from "./types";

// Material plus piece-square values, generated from small formulas (distance to the centre,
// advancement, king shelter). White is positive, Black negative, indexed by (piece << 7) | square.

export const MATERIAL_MG = [0, 90, 320, 335, 500, 975, 0] as const;
export const MATERIAL_EG = [0, 105, 305, 330, 545, 1000, 0] as const;
export const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0] as const;
export const TOTAL_PHASE = 24;

const KING_FILE_MG = [8, 20, 14, -10, -14, 2, 22, 12] as const;
const PAWN_RANK_MG = [0, 0, 2, 6, 14, 28, 46, 0] as const;
const PAWN_RANK_EG = [0, 0, 6, 16, 32, 56, 90, 0] as const;

const centre = (file: number, rank: number): number =>
  Math.min(file, 7 - file) + Math.min(rank, 7 - rank);

const pstMg = (type: number, file: number, rank: number): number => {
  const c = centre(file, rank);
  switch (type) {
    case PAWN: {
      const centreFile = file === 3 || file === 4 ? 1 : 0;
      const edge = file === 0 || file === 7 ? -5 : 0;
      return (PAWN_RANK_MG[rank] ?? 0) + edge + (rank >= 2 && rank <= 4 ? centreFile * 8 : 0);
    }
    case KNIGHT:
      return c * 9 - 30 + (rank === 0 ? -8 : 0);
    case BISHOP:
      return c * 4 - 10 + (rank === 0 ? -6 : 0) + (file === rank || file + rank === 7 ? 4 : 0);
    case ROOK:
      return (rank === 6 ? 10 : 0) + (file === 3 || file === 4 ? 5 : 0) + (rank === 0 ? 0 : -2);
    case QUEEN:
      return c * 2 - 6 + (rank === 0 ? -4 : 0);
    default:
      return (KING_FILE_MG[file] ?? 0) - rank * 24;
  }
};

const pstEg = (type: number, file: number, rank: number): number => {
  const c = centre(file, rank);
  switch (type) {
    case PAWN:
      return (PAWN_RANK_EG[rank] ?? 0) + (file === 0 || file === 7 ? -4 : 0);
    case KNIGHT:
      return c * 8 - 26;
    case BISHOP:
      return c * 4 - 8;
    case ROOK:
      return rank === 6 ? 14 : 0;
    case QUEEN:
      return c * 4 - 10;
    default:
      return c * 11 - 30;
  }
};

const build = (material: readonly number[], pst: typeof pstMg): Int16Array => {
  const table = new Int16Array(16 * 128);
  for (let type = PAWN; type <= KING; type++) {
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const value = (material[type] ?? 0) + pst(type, file, rank);
        const mirrored = (7 - rank) * 16 + file;
        table[(type << 7) | (rank * 16 + file)] = value;
        table[((type | 8) << 7) | mirrored] = -value;
      }
    }
  }
  return table;
};

export const MG_TABLE = build(MATERIAL_MG, pstMg);
export const EG_TABLE = build(MATERIAL_EG, pstEg);
