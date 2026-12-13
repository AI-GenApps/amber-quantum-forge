import { UNDO_LIMIT } from "@web-games/hex-hive-core";
import type { SaveSchema } from "@web-games/kit";

/** App-level progress that the core save does not hold. */
export interface Meta {
  readonly onboarded: boolean;
  /** Undos left in the game in progress (the core save holds only seed and moves). */
  readonly undosLeft: number;
  /** UTC date of the daily board whose single attempt was started, or null. */
  readonly dailyAttempt: string | null;
  readonly totalMoves: number;
  /** Games in which the queen was made. */
  readonly wins: number;
}

export const META_KEY = "hex-hive.meta";

export const defaultMeta = (): Meta => ({
  onboarded: false,
  undosLeft: UNDO_LIMIT,
  dailyAttempt: null,
  totalMoves: 0,
  wins: 0,
});

const count = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;

const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export const parseMeta = (data: unknown): Meta | null => {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const input = data as Record<string, unknown>;
  const undosLeft = count(input.undosLeft);
  const totalMoves = count(input.totalMoves);
  const wins = count(input.wins);
  if (undosLeft === null || undosLeft > UNDO_LIMIT || totalMoves === null || wins === null) {
    return null;
  }
  const attempt = input.dailyAttempt;
  return {
    onboarded: input.onboarded === true,
    undosLeft,
    dailyAttempt: isDate(attempt) ? attempt : null,
    totalMoves,
    wins,
  };
};

export const metaSchema: SaveSchema<Meta> = {
  key: META_KEY,
  version: 1,
  defaults: defaultMeta,
  parse: parseMeta,
};
