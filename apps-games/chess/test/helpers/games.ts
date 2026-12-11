import { type Color, type Move, WHITE } from "@web-games/chess-core";
import type { ChessSave, GameInProgress } from "../../src/save/types";

export const gameFrom = (fen: string, overrides: Partial<GameInProgress> = {}): GameInProgress => ({
  mode: "pass",
  opponent: null,
  playerColor: WHITE as Color,
  initialFen: fen,
  moves: [],
  hintsUsed: 0,
  takebacks: 0,
  seed: 7,
  startedOn: "2026-12-10",
  clock: null,
  faceToFace: false,
  ...overrides,
});

export const withGame =
  (game: GameInProgress) =>
  (base: ChessSave): ChessSave => ({ ...base, game });

export const resumeRoute = (game: GameInProgress) =>
  ({
    name: "game",
    params: { mode: game.mode, opponent: game.opponent, side: "white", resume: true },
  }) as const;

export const destinationsFrom = (moves: readonly Move[], from: number): number[] =>
  moves.filter((move) => move.from === from).map((move) => move.to);
