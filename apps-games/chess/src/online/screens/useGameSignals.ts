import { useEffect, useRef } from "preact/hooks";
import type { Announcer } from "../../a11y/announcer";
import type { Feedback, FeedbackEvent } from "../../feedback/feedback";
import { t } from "../../strings";
import type { OnlineMatch } from "../match-state";
import { nameOf, resultTitle } from "./status";

export const moveEventOf = (san: string): FeedbackEvent => {
  if (san.includes("#") || san.includes("+")) return "check";
  if (san.includes("=")) return "promote";
  if (san.startsWith("O-O")) return "castle";
  return san.includes("x") ? "capture" : "move";
};

/** Sound, haptics and spoken updates for what happens after the screen opened (not for the first load). */
export const useGameSignals = (
  match: OnlineMatch | null,
  feedback: Feedback,
  announcer: Announcer,
): void => {
  const before = useRef<{ id: string; moves: number; status: string } | null>(null);
  useEffect(() => {
    if (match === null) return;
    const last = before.current;
    before.current = { id: match.id, moves: match.moves.length, status: match.status };
    if (last === null || last.id !== match.id) return;
    const me = match.yourColor;
    if (match.moves.length > last.moves) {
      const san = match.sans.at(-1) ?? "";
      const mover = match.moves.length % 2 === 1 ? "white" : "black";
      feedback.emit(moveEventOf(san));
      if (mover !== me) announcer.say(t("og.say.move", { name: nameOf(match, mover), san }));
    }
    if (last.status === "active" && match.status !== "active") {
      const drawn = match.result === "1/2-1/2" || match.status === "aborted";
      const won = me !== null && match.result === (me === "white" ? "1-0" : "0-1");
      feedback.emit(drawn ? "draw" : won ? "win" : "lose");
      announcer.say(t("say.result", { result: resultTitle(match) }));
    }
  }, [match, feedback, announcer]);
};
