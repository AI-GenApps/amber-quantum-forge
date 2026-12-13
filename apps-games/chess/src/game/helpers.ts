import {
  BLACK,
  type Color,
  castleSquares,
  type GameResultToken,
  type GameStatus,
  type Move,
  MoveFlag,
  type Position,
  type Square,
  WHITE,
} from "@web-games/chess-core";
import type { FeedbackEvent } from "../feedback/feedback";
import type { PlayerNames } from "../save/types";
import { t } from "../strings";
import { nameOfColor } from "./names";
import type { FinishReason, GameView } from "./view-types";

export const MAX_HINTS = 3;
export const TICK_MS = 200;
export const TICK_WARNING_MS = 10_000;

export const statusReason = (status: GameStatus): FinishReason | null => {
  if (status.kind === "checkmate") return "checkmate";
  if (status.kind === "stalemate") return "stalemate";
  if (status.kind === "draw") return status.reason;
  return null;
};

export const checkedKing = (position: Position, status: GameStatus): Square | null =>
  status.kind === "check" || status.kind === "checkmate"
    ? (position.kings[position.turn] ?? null)
    : null;

export const resultForResign = (resigning: Color): GameResultToken =>
  resigning === WHITE ? "0-1" : "1-0";

export const startingColor = (side: "white" | "black" | "random", seed: number): Color =>
  side === "white" ? WHITE : side === "black" ? BLACK : ((seed & 1) as Color);

/**
 * What the board animates for a move. A castle moves two pieces and, in Chess960, is written "king takes
 * own rook", so both slides come from where the king and the rook stand before and after.
 */
export interface Slides {
  readonly slide: GameView["slide"];
  readonly rookSlide: GameView["rookSlide"];
}

export const NO_SLIDES: Slides = { slide: null, rookSlide: null };

export const slidesOf = (move: Move, before: Position, key: number): Slides => {
  if ((move.flags & MoveFlag.Castle) === 0) {
    return { slide: { from: move.from, to: move.to, key }, rookSlide: null };
  }
  const squares = castleSquares(before, move, before.turn);
  return {
    slide: { from: squares.kingFrom, to: squares.kingTo, key },
    rookSlide: { from: squares.rookFrom, to: squares.rookTo, key },
  };
};

export const moveEvent = (move: Move, giveCheck: boolean): FeedbackEvent => {
  if (giveCheck) return "check";
  if (move.promotion !== 0) return "promote";
  if (move.flags & MoveFlag.Castle) return "castle";
  return move.flags & (MoveFlag.Capture | MoveFlag.EnPassant) ? "capture" : "move";
};

const humanWins = (token: GameResultToken, human: Color): boolean =>
  token === (human === WHITE ? "1-0" : "0-1");

export const finishEvent = (token: GameResultToken, vsAi: boolean, human: Color): FeedbackEvent => {
  if (vsAi && !humanWins(token, human) && token !== "1/2-1/2") return "lose";
  return token === "1/2-1/2" ? "draw" : "win";
};

export const resultLine = (
  token: GameResultToken,
  vsAi: boolean,
  human: Color,
  names: PlayerNames | null = null,
): string => {
  if (token === "1/2-1/2") return t("result.draw");
  if (!vsAi && names !== null)
    return t("result.nameWins", { name: nameOfColor(names, token === "1-0" ? WHITE : BLACK) });
  if (!vsAi) return token === "1-0" ? t("result.whiteWins") : t("result.blackWins");
  return humanWins(token, human) ? t("result.youWon") : t("result.youLost");
};
