import { chess960Fen, parseFen, START_FEN } from "@web-games/chess-core";
import type { StartMode } from "../../save/config-types";

/** The pieces of a start position by square, for the preview boards. */
export const startBoardOf = (mode: StartMode, chess960Id: number): readonly number[] => {
  const parsed = parseFen(mode === "chess960" ? chess960Fen(chess960Id) : START_FEN);
  return parsed.ok ? Array.from(parsed.position.board) : [];
};
