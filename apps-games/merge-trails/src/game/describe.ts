import type { TrailEvent } from "@web-games/merge-trails-core";
import { levelDef, type State } from "@web-games/merge-trails-core";
import type { FeedbackEvent } from "../feedback/feedback";

export const levelOf = (state: State) => (state.mode === "level" ? levelDef(state.level) : null);

/** The sounds and touches of one move: the best merge, ice, lock, or a plain slide. */
export const feedbackFor = (events: readonly TrailEvent[]): FeedbackEvent[] => {
  const out: FeedbackEvent[] = [];
  const merges = events.flatMap((event) => (event.type === "merge" ? [event.tier] : []));
  if (merges.length > 0) out.push({ type: "merge", tier: Math.max(...merges) });
  else out.push({ type: "slide" });
  if (events.some((event) => event.type === "iceBreak")) out.push({ type: "ice" });
  if (events.some((event) => event.type === "lockOpen")) out.push({ type: "lock" });
  const won = events.some((event) => event.type === "won");
  const lost = events.some((event) => event.type === "lost");
  if (won) out.push({ type: "win" });
  if (lost) out.push({ type: "lose" });
  return out;
};
