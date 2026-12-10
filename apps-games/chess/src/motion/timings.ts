export const SLIDE_MIN_MS = 120;
export const SLIDE_MAX_MS = 220;
export const CAPTURE_FADE_MS = 160;
export const CHECK_PULSE_MS = 560;
export const FLOURISH_MS = 900;
export const COUNT_STEP_MS = 240;
export const UNLOCK_MS = 520;
export const UNLOCK_STAGGER_MS = 90;

const MAX_DISTANCE = 7;

export const slideMs = (squares: number, reduced: boolean): number => {
  if (reduced) return 0;
  const clamped = Math.min(MAX_DISTANCE, Math.max(1, Math.round(squares)));
  const share = (clamped - 1) / (MAX_DISTANCE - 1);
  return Math.round(SLIDE_MIN_MS + share * (SLIDE_MAX_MS - SLIDE_MIN_MS));
};

export const scaledMs = (ms: number, reduced: boolean): number => (reduced ? 0 : ms);
