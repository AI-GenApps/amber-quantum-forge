import type { AudioManager, Haptics } from "@web-games/kit";
import { playSound } from "./sound";
import type { SoundId } from "./synth";

export type FeedbackEvent =
  | "pick"
  | "place"
  | "flip"
  | "draw"
  | "foundation"
  | "illegal"
  | "undo"
  | "button"
  | "win"
  | "star"
  | "deal"
  | "hint";

export interface Feedback {
  fire(event: FeedbackEvent): void;
}

const SOUND: Readonly<Record<FeedbackEvent, SoundId | null>> = {
  pick: "pick",
  place: "place",
  flip: "flip",
  draw: "draw",
  foundation: "foundation",
  illegal: "illegal",
  undo: "undo",
  button: "button",
  win: "win",
  star: "star",
  deal: "deal",
  hint: "button",
};

export const createFeedback = (audio: AudioManager, haptics: Haptics): Feedback => ({
  fire(event) {
    const sound = SOUND[event];
    if (sound) playSound(audio, sound, event === "button" ? 0.6 : 1);
    switch (event) {
      case "pick":
        haptics.selection();
        break;
      case "place":
      case "draw":
      case "deal":
        haptics.impact("light");
        break;
      case "foundation":
        haptics.impact("medium");
        break;
      case "illegal":
        haptics.notify("warning");
        break;
      case "win":
        haptics.notify("success");
        break;
      default:
        break;
    }
  },
});

export const silentFeedback: Feedback = { fire: () => undefined };
