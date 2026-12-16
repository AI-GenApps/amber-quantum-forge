import { clonePosition } from "@web-games/chess-core";
import { createGridGame } from "../../kits/grid";
import type { GameCore } from "../../match/types";
import { type ChessView, chessBot } from "./bot";
import { type ChessAction, type ChessState, chessSpec } from "./rules";

export { CHESS_PERSONAS, type ChessView, chessBot } from "./bot";
export type { ChessAction, ChessState } from "./rules";

/** Catalog metadata for game 74. */
export const metadata = {
  id: 74,
  slug: "chess",
  name: "Chess",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

const grid = createGridGame<ChessState, ChessAction>(chessSpec);

/** The core: a thin wrapper around chess-core's rules and search; one round per match. */
export const core: GameCore<ChessState, ChessAction, ChessView> = {
  ...grid,
  bot: chessBot,
  botThinkTicks: { 1: 48, 2: 60, 3: 72 },
  // chess-core positions are mutable, so a seat never gets the stored one.
  view: (state, seat) => ({ ...state, position: clonePosition(state.position), you: seat }),
};

export const chessCore = core;
export const chessMetadata = metadata;
