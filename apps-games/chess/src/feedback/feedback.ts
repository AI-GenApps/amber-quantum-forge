import type { AudioManager, Haptics } from "@web-games/kit";
import { SOUNDS } from "../audio/sounds";
import { FEEDBACK_EVENTS, type FeedbackEvent, type FeedbackListener } from "./events";
import { HAPTIC_PLAN, type Pulse, playHaptics, timerPulse } from "./haptics";

export { FEEDBACK_EVENTS, type FeedbackEvent, type FeedbackListener };

export interface Feedback {
  emit(event: FeedbackEvent): void;
  subscribe(listener: FeedbackListener): () => void;
}

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
  readonly pulse?: Pulse;
}

export const createFeedback = (deps: FeedbackDeps): Feedback => {
  const listeners = new Set<FeedbackListener>();
  const pulse = deps.pulse ?? timerPulse;
  return {
    emit(event) {
      deps.audio.play(event, { volume: SOUNDS[event].volume });
      playHaptics(deps.haptics, HAPTIC_PLAN[event], pulse);
      for (const listener of [...listeners]) listener(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
