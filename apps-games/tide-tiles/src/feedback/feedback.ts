import type { Haptics } from "@web-games/kit";
import type { FeedbackEvent } from "./events";
import type { Synth } from "./synth";

export { FEEDBACK_EVENTS, type FeedbackEvent } from "./events";

export interface Feedback {
  emit(event: FeedbackEvent): void;
  subscribe(listener: (event: FeedbackEvent) => void): () => void;
}

type HapticStep =
  | { readonly kind: "impact"; readonly style: "light" | "medium" | "heavy" }
  | { readonly kind: "notify"; readonly type: "success" | "warning" | "error" };

/** Haptics on merges (light, medium for a big one), tide changes and the end of a run. */
export const HAPTIC_PLAN: Readonly<Record<FeedbackEvent, HapticStep | null>> = {
  move: null,
  merge: { kind: "impact", style: "light" },
  bigMerge: { kind: "impact", style: "medium" },
  tideRise: { kind: "notify", type: "warning" },
  tideRecede: { kind: "notify", type: "success" },
  undo: { kind: "impact", style: "light" },
  illegal: null,
  button: null,
  sheet: null,
  win: { kind: "notify", type: "success" },
  gameOver: { kind: "notify", type: "error" },
};

export interface FeedbackDeps {
  readonly synth: Pick<Synth, "play">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
}

export const createFeedback = (deps: FeedbackDeps): Feedback => {
  const listeners = new Set<(event: FeedbackEvent) => void>();
  return {
    emit(event) {
      deps.synth.play(event);
      const step = HAPTIC_PLAN[event];
      if (step?.kind === "impact") deps.haptics.impact(step.style);
      else if (step?.kind === "notify") deps.haptics.notify(step.type);
      for (const listener of [...listeners]) listener(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
