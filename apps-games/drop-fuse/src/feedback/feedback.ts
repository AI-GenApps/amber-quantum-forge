import type { AudioManager, Haptics, ImpactStyle, NotificationKind } from "@web-games/kit";
import { SOUNDS } from "../audio/sounds";
import type { FeedbackEvent } from "./events";

export { FEEDBACK_EVENTS, type FeedbackEvent } from "./events";

type Step = { readonly impact: ImpactStyle } | { readonly notify: NotificationKind } | null;

/** Haptics per event: a tap for each drop, a firmer one for every fuse, a buzz for the end. */
export const HAPTIC_PLAN: Readonly<Record<FeedbackEvent, Step>> = {
  drop: { impact: "light" },
  fuse: { impact: "medium" },
  chain: { impact: "heavy" },
  milestone: { notify: "success" },
  win: { notify: "success" },
  over: { notify: "error" },
  undo: { impact: "light" },
  button: null,
};

export interface FeedbackOptions {
  /** Pitch of a fuse sound rises with its tier and the chain link. */
  readonly rate?: number;
}

export interface Feedback {
  emit(event: FeedbackEvent, options?: FeedbackOptions): void;
}

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
}

export const createFeedback = (deps: FeedbackDeps): Feedback => ({
  emit(event, options = {}) {
    deps.audio.play(event, { volume: SOUNDS[event].volume, rate: options.rate ?? 1 });
    const step = HAPTIC_PLAN[event];
    if (step === null) return;
    if ("impact" in step) deps.haptics.impact(step.impact);
    else deps.haptics.notify(step.notify);
  },
});

/** Sound pitch for a fuse into `tier` at chain link `link`: a semitone per step, capped. */
export const fuseRate = (tier: number, link: number): number =>
  2 ** (Math.min(12, tier - 1 + (link - 1) * 2) / 12) * 0.9;
