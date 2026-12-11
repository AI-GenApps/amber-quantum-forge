import {
  BLACK,
  type Color,
  type GameResultToken,
  type GameStatus,
  type Move,
  MoveFlag,
  type Position,
  type Square,
  WHITE,
} from "@web-games/chess-core";
import type { FeedbackEvent } from "../feedback/feedback";
import { t } from "../strings";
import type { FinishReason } from "./view-types";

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

export const resultLine = (token: GameResultToken, vsAi: boolean, human: Color): string => {
  if (token === "1/2-1/2") return t("result.draw");
  if (!vsAi) return token === "1-0" ? t("result.whiteWins") : t("result.blackWins");
  return humanWins(token, human) ? t("result.youWon") : t("result.youLost");
};
