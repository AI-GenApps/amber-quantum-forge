import { isUtcDate, MAX_ENCODED_LENGTH } from "@web-games/arcade-contract";
import type { SaveSchema } from "@web-games/kit";
import type { DailyRun, Meta } from "./types";

export const UNDO_LIMIT = 3;
export const META_VERSION = 1;

export const defaultMeta = (): Meta => ({
  version: 1,
  onboarded: false,
  colourBlind: false,
  showNumbers: false,
  undosLeft: UNDO_LIMIT,
  dailyRun: null,
});

const parseDailyRun = (value: unknown): DailyRun | null => {
  if (typeof value !== "object" || value === null) return null;
  const { date, moves, finished } = value as Record<string, unknown>;
  if (typeof date !== "string" || !isUtcDate(date)) return null;
  if (typeof moves !== "string" || moves.length > MAX_ENCODED_LENGTH) return null;
  return { date, moves, finished: finished === true };
};

/** Keeps known fields, repairs the rest from defaults; never rejects (a broken meta must not block play). */
export const parseMeta = (data: unknown): Meta | null => {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const raw = data as Record<string, unknown>;
  const base = defaultMeta();
  const undos = raw.undosLeft;
  return {
    version: 1,
    onboarded: raw.onboarded === true,
    colourBlind: raw.colourBlind === true,
    showNumbers: raw.showNumbers === true,
    undosLeft:
      typeof undos === "number" && Number.isInteger(undos) && undos >= 0 && undos <= UNDO_LIMIT
        ? undos
        : base.undosLeft,
    dailyRun: parseDailyRun(raw.dailyRun),
  };
};

export const metaSchema: SaveSchema<Meta> = {
  key: "tide-tiles.meta",
  version: META_VERSION,
  defaults: defaultMeta,
  parse: parseMeta,
};
