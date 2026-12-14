export {
  BOARD_SIZE,
  CELL_COUNT,
  LINES,
  type Mark,
  markAt,
  type TicTacToeAction,
  type TicTacToeState,
} from "./rules";
export { core, spec } from "./spec";

export const meta = {
  id: 33,
  slug: "tic-tac-toe",
  name: "Tic Tac Toe",
  arch: "GT",
  minTouchPoints: 1,
  hasBot: true,
} as const;
