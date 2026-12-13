/** Moments the player should feel or hear. The session emits them; audio and haptics map them. */
export type FeedbackEvent =
  | "slide"
  | "merge"
  | "milestone"
  | "win"
  | "gameover"
  | "illegal"
  | "undo";

export interface Feedback {
  /** `tier` pitches a merge: higher tiers sound higher and hit harder. */
  emit(event: FeedbackEvent, tier?: number): void;
}

export const silentFeedback: Feedback = { emit: () => undefined };
