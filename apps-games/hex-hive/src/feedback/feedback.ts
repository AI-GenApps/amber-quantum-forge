import type { AudioManager, Haptics } from "@web-games/kit";
import type { Feedback, FeedbackEvent } from "./events";

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
}

const VOLUME: Readonly<Record<FeedbackEvent, number>> = {
  slide: 0.6,
  merge: 0.8,
  milestone: 0.8,
  win: 0.9,
  gameover: 0.8,
  illegal: 0.5,
  undo: 0.6,
};

/** Merges are pitched up the ladder: tier 1 is the base note, tier 14 is about an octave higher. */
export const mergeRate = (tier: number): number => 0.85 + Math.min(Math.max(tier, 1), 14) * 0.05;

export const createFeedback = ({ audio, haptics }: FeedbackDeps): Feedback => ({
  emit(event, tier = 1) {
    audio.play(event, {
      volume: VOLUME[event],
      ...(event === "merge" ? { rate: mergeRate(tier) } : {}),
    });
    switch (event) {
      case "merge":
        haptics.impact(tier >= 5 ? "medium" : "light");
        break;
      case "milestone":
        haptics.impact("medium");
        break;
      case "win":
        haptics.notify("success");
        break;
      case "gameover":
        haptics.notify("warning");
        break;
      case "illegal":
        haptics.impact("light");
        break;
      default:
        break;
    }
  },
});
