import { formatClock } from "@web-games/chess-core";
import { t } from "../../strings";
import { deadlineLeft, remainingOf } from "../clock";
import type { OnlineMatch } from "../match-state";
import { otherColor } from "../match-state";
import type { SessionState } from "../session-types";
import type { WireColor } from "../wire";

export const nameOf = (match: OnlineMatch, color: WireColor): string => match[color].nickname;

export type LinkNotice = "connecting" | "reconnecting" | "polling" | "opponent-gone" | null;

/** Which connection message to show, if any. A problem with our own link wins over the opponent's. */
export const linkNotice = (state: SessionState): LinkNotice => {
  const { link, match } = state;
  if (match === null || match.status !== "active") return null;
  if (link === "reconnecting") return "reconnecting";
  if (link === "polling") return "polling";
  if (link === "connecting" || link === "idle") return "connecting";
  return state.opponentOnline === false ? "opponent-gone" : null;
};

export const linkText = (state: SessionState, now: number): string => {
  const { match } = state;
  const notice = linkNotice(state);
  if (match === null || notice === null) return "";
  if (notice === "connecting") return t("og.connecting");
  if (notice === "reconnecting") return t("og.reconnecting");
  if (notice === "polling") return t("og.polling");
  const theirs = match.yourColor === null ? "white" : otherColor(match.yourColor);
  const left = remainingOf(match.clock, theirs, now);
  return left === null
    ? t("og.opponentGoneUntimed", { name: nameOf(match, theirs) })
    : t("og.opponentGone", { name: nameOf(match, theirs), time: formatClock(left) });
};

/** One line under the board: whose move it is, or how the game ended. */
export const bannerLine = (state: SessionState, now: number, result: string): string => {
  const { match, pending } = state;
  if (match === null) return t("og.loading");
  if (match.status !== "active") return result;
  const mine = match.yourColor;
  const first = match.moves.length < 2;
  const window = first ? deadlineLeft(match.clock, now) : null;
  if (mine !== null && mine === match.turn) {
    if (pending !== null) return t("og.sending");
    return window === null ? t("og.yourMove") : t("og.firstMoveYou", { time: formatClock(window) });
  }
  const name = nameOf(match, match.turn);
  return window === null
    ? t("og.theirMove", { name })
    : t("og.firstMove", { name, time: formatClock(window) });
};

export const REASON_KEYS = {
  checkmate: "oreason.checkmate",
  stalemate: "oreason.stalemate",
  insufficient_material: "oreason.insufficient_material",
  fifty_move: "oreason.fifty_move",
  threefold: "oreason.threefold",
  resign: "oreason.resign",
  timeout: "oreason.timeout",
  timeout_vs_insufficient: "oreason.timeout_vs_insufficient",
  draw_agreement: "oreason.draw_agreement",
  aborted: "oreason.aborted",
  first_move_timeout: "oreason.first_move_timeout",
  abandoned: "oreason.abandoned",
} as const;

/** "You won", "Draw", "Game aborted"... from the viewer's side. */
export const resultTitle = (match: OnlineMatch): string => {
  if (match.status === "aborted") return t("og.aborted");
  if (match.result === "1/2-1/2") return t("result.draw");
  if (match.yourColor === null)
    return match.result === "1-0" ? t("result.whiteWins") : t("result.blackWins");
  const won = match.result === (match.yourColor === "white" ? "1-0" : "0-1");
  return won ? t("og.won") : t("og.lost");
};
