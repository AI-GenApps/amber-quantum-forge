import type { AudioManager, Haptics } from "@web-games/kit";

export const FEEDBACK_EVENTS = [
  "select",
  "move",
  "capture",
  "check",
  "castle",
  "promote",
  "illegal",
  "button",
  "sheet",
  "win",
  "lose",
  "draw",
  "puzzle-solved",
  "puzzle-wrong",
  "star",
  "unlock",
] as const;

export type FeedbackEvent = (typeof FEEDBACK_EVENTS)[number];

export type FeedbackListener = (event: FeedbackEvent) => void;

export interface Feedback {
  emit(event: FeedbackEvent): void;
  subscribe(listener: FeedbackListener): () => void;
}

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play">;
  readonly haptics: Pick<Haptics, "impact" | "notify" | "selection">;
  readonly pulse?: (run: () => void) => void;
}

const DOUBLE_PULSE_MS = 110;

export const createFeedback = (deps: FeedbackDeps): Feedback => {
  const listeners = new Set<FeedbackListener>();
  const later = deps.pulse ?? ((run) => void setTimeout(run, DOUBLE_PULSE_MS));
  const buzz = (event: FeedbackEvent): void => {
    const { haptics } = deps;
    switch (event) {
      case "select":
        haptics.selection();
        break;
      case "capture":
        haptics.impact("medium");
        break;
      case "check":
        haptics.impact("heavy");
        later(() => haptics.impact("heavy"));
        break;
      case "win":
      case "puzzle-solved":
        haptics.notify("success");
        break;
      case "lose":
        haptics.notify("error");
        break;
      case "illegal":
      case "puzzle-wrong":
        haptics.notify("warning");
        break;
      case "move":
      case "castle":
      case "promote":
        haptics.impact("light");
        break;
      default:
        break;
    }
  };
  return {
    emit(event) {
      deps.audio.play(event);
      buzz(event);
      for (const listener of [...listeners]) listener(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
