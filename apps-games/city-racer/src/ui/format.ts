/** 62.345 -> "1:02.34" */
export function formatTime(seconds: number): string {
  const cents = Math.round(seconds * 100);
  const minutes = Math.floor(cents / 6000);
  const rest = ((cents % 6000) / 100).toFixed(2).padStart(5, "0");
  return `${minutes}:${rest}`;
}

export function formatDelta(seconds: number): string {
  return `${seconds < 0 ? "-" : "+"}${Math.abs(seconds).toFixed(2)}`;
}

/** A gap in a race: 0.84 -> "+0.8 s" */
export function formatGap(seconds: number): string {
  return `${seconds < 0 ? "-" : "+"}${Math.abs(seconds).toFixed(1)} s`;
}
