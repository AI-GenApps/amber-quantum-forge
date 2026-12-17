/// Display helpers for the admin multiplayer page. Plain strings, no locale or time zone, so the
/// server render and any test agree.

const DASH = "-";

/** `1.5 s`, `42 ms`, `3 min 5 s`, `2 h 4 min`; a dash for a missing value. */
export function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return DASH;
  if (ms < 1_000) return `${Math.round(ms)} ms`;
  if (ms < 10_000) return `${(ms / 1_000).toFixed(1)} s`;
  const seconds = Math.round(ms / 1_000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    const rest = seconds % 60;
    return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
  }
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  return restMinutes === 0 ? `${hours} h` : `${hours} h ${restMinutes} min`;
}

/** A ratio from 0 to 1 as a percentage with at most one decimal (`12.5%`, `40%`); a dash for null. */
export function formatPercent(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return DASH;
  const percent = Math.round(ratio * 1_000) / 10;
  return `${percent}%`;
}

/** A count with thousands separators; a dash for null. */
export function formatCount(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return DASH;
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Game ids as titles: `ludo` becomes `Ludo`, `dice-duel` becomes `Dice Duel`. */
export function formatGameName(gameId: string): string {
  return gameId
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
