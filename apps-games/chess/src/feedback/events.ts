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
