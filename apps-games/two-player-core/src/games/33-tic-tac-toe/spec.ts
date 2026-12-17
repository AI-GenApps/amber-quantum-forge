import { createGridGame, type GridGameSpec } from "../../kits/grid";
import { otherSeat } from "../../match/seats";
import {
  initialState,
  isCell,
  legalCells,
  openTwos,
  place,
  type TicTacToeAction,
  type TicTacToeState,
} from "./rules";

/**
 * Bot strength through the grid kit's minimax bot. Easy sees one move ahead (takes a win, blocks
 * a threat, otherwise plays loosely) and often ignores even that; hard searches the whole tree
 * and never loses. The node budget is large enough that hard is never cut short.
 */
export const spec: GridGameSpec<TicTacToeState, TicTacToeAction> = {
  id: "33-tic-tac-toe",
  match: { pointsToWin: 3, maxRounds: 5 },
  botThinkTicks: { 1: 30, 2: 42, 3: 54 },
  minimax: {
    maxNodes: 2_000_000,
    levels: {
      1: { depth: 1, blunder: 0.3 },
      2: { depth: 3, blunder: 0.12 },
      3: { depth: 9, blunder: 0 },
    },
  },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state) => legalCells(state).map((cell) => ({ cell })),
  play: (state, seat, action) => place(state, seat, action),
  result: (state) => state.winner,
  // Losing an open threat of your own outweighs building one, so a depth-1 search blocks.
  evaluate: (state, seat) =>
    openTwos(state.board, seat) - 3 * openTwos(state.board, otherSeat(seat)),
  actionKey: (action) => (isCell(action?.cell) ? String(action.cell) : "invalid"),
};

export const core = createGridGame(spec);
