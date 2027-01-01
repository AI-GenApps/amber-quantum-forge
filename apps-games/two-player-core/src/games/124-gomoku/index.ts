import type { GameCore } from "../../match/types";
import { gomokuBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, view } from "./rules";
import type { GomokuAction, GomokuState, GomokuView } from "./types";

export { CELLS, LINE, markOf, SIZE, winningCells } from "./rules";
export * from "./types";

/** Catalog metadata for game 124. */
export const meta = {
  id: 124,
  slug: "gomoku",
  name: "Gomoku",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Five or more stones in a line win. One board is one match; a rematch swaps who starts. */
export const core: GameCore<GomokuState, GomokuAction, GomokuView> = {
  id: "124-gomoku",
  kind: "turn",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: gomokuBot,
  botThinkTicks: { 1: 54, 2: 42, 3: 30 },
  init: initialState,
  actor: (state) => state.turn,
  isLegal,
  apply,
  legalActions,
  outcome,
  view,
};
