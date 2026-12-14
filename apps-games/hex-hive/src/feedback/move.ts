import type { HexEvent } from "@web-games/hex-hive-core";
import type { Feedback } from "./events";
/** The move itself first (merge pitched by the highest tier merged, else a slide), then what it caused. */
export const emitFeedback = (feedback: Feedback, events: readonly HexEvent[]): void => {
  const merged = Math.max(
    0,
    ...events.flatMap((event) => (event.type === "merge" ? [event.tier] : [])),
  );
  if (merged > 0) feedback.emit("merge", merged);
  else feedback.emit("slide");
  for (const event of events) {
    if (event.type === "milestone") feedback.emit("milestone", event.tier);
    else if (event.type === "win") feedback.emit("win");
    else if (event.type === "gameOver") feedback.emit("gameover");
  }
};
