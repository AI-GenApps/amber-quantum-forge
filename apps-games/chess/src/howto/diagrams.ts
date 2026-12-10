import { type Square, START_FEN, toSquare } from "@web-games/chess-core";
import type { HowToPage } from "../app/routes";

export interface DiagramSpec {
  readonly fen: string;
  readonly arrow: { readonly from: Square; readonly to: Square } | null;
  readonly last: { readonly from: Square; readonly to: Square } | null;
  readonly check: Square | null;
  readonly coordinates: boolean;
}

const sq = (file: number, rank: number): Square => toSquare(file, rank);

export const DIAGRAMS: Readonly<Record<HowToPage, DiagramSpec>> = {
  board: { fen: START_FEN, arrow: null, last: null, check: null, coordinates: true },
  special: {
    fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    arrow: { from: sq(4, 0), to: sq(6, 0) },
    last: null,
    check: null,
    coordinates: false,
  },
  ending: {
    fen: "R5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1",
    arrow: null,
    last: { from: sq(0, 0), to: sq(0, 7) },
    check: sq(6, 7),
    coordinates: false,
  },
  notation: {
    fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    arrow: null,
    last: { from: sq(6, 0), to: sq(5, 2) },
    check: null,
    coordinates: true,
  },
  puzzles: {
    fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
    arrow: { from: sq(3, 4), to: sq(2, 6) },
    last: null,
    check: null,
    coordinates: false,
  },
  daily: {
    fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
    arrow: { from: sq(0, 0), to: sq(0, 7) },
    last: null,
    check: null,
    coordinates: false,
  },
};
