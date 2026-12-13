export const FEEDBACK_EVENTS = [
  "move",
  "merge",
  "bigMerge",
  "tideRise",
  "tideRecede",
  "undo",
  "illegal",
  "button",
  "sheet",
  "win",
  "gameOver",
] as const;

export type FeedbackEvent = (typeof FEEDBACK_EVENTS)[number];
