export const FEEDBACK_EVENTS = [
  "drop",
  "fuse",
  "chain",
  "milestone",
  "win",
  "over",
  "undo",
  "button",
] as const;

export type FeedbackEvent = (typeof FEEDBACK_EVENTS)[number];
