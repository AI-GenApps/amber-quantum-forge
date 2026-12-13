import {
  migrateSaveData,
  parseSave,
  SAVE_VERSION,
  type SolitaireSave,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";
import {
  DEFAULT_LEADERBOARD_LIMIT,
  MAX_DAILY_MOVES,
  MAX_DISPLAY_NAME,
  MAX_LEADERBOARD_LIMIT,
  MIN_DISPLAY_NAME,
} from "./contracts";
import { SolitaireError } from "./errors";

const invalid = (message: string): SolitaireError =>
  new SolitaireError(400, "solitaire_invalid_request", message);

export const asObject = (body: unknown): Record<string, unknown> => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw invalid("A JSON object body is required");
  }
  return body as Record<string, unknown>;
};

const integer = (value: unknown, name: string, min: number, max: number): number => {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`${name} must be an integer between ${min} and ${max}`);
  }
  return value;
};

const DISPLAY_NAME = /^[A-Za-z0-9_-]+(?: [A-Za-z0-9_-]+)*$/;

export const parseDisplayName = (body: Record<string, unknown>): string => {
  const raw = body.displayName;
  const name = typeof raw === "string" ? raw.trim() : "";
  if (
    name.length < MIN_DISPLAY_NAME ||
    name.length > MAX_DISPLAY_NAME ||
    !DISPLAY_NAME.test(name)
  ) {
    throw new SolitaireError(
      400,
      "solitaire_invalid_display_name",
      `displayName must be ${MIN_DISPLAY_NAME} to ${MAX_DISPLAY_NAME} letters, digits, underscores, hyphens or single spaces`,
    );
  }
  return name;
};

export const parseVariant = (value: unknown): VariantId => {
  if (typeof value === "string" && (VARIANT_IDS as readonly string[]).includes(value)) {
    return value as VariantId;
  }
  throw invalid(`variant must be one of ${VARIANT_IDS.join(", ")}`);
};

export interface SaveInput {
  baseRevision: number;
  save: SolitaireSave;
}

/**
 * `baseRevision` is the revision the client last saw (0 for none). The payload is migrated from
 * its `schemaVersion` to the current one and normalised by the core validator, which repairs
 * fields, drops locked cosmetics and keeps only in-progress games that replay legally; the
 * normalised save is what is stored.
 */
export const parseSaveInput = (body: Record<string, unknown>): SaveInput => {
  const baseRevision = integer(body.baseRevision, "baseRevision", 0, 2_000_000_000);
  const schemaVersion = integer(body.schemaVersion, "schemaVersion", 1, SAVE_VERSION);
  let save: SolitaireSave | null;
  try {
    save = parseSave(migrateSaveData(body.payload, schemaVersion));
  } catch {
    save = null;
  }
  if (save === null) {
    throw new SolitaireError(
      422,
      "solitaire_invalid_save",
      "payload is not a valid Solitaire save for this schemaVersion",
    );
  }
  return { baseRevision, save };
};

const MOVE_TEXT = /^[A-Za-z0-9_-]+$/;

export interface DailyResultInput {
  date: string;
  variant: VariantId;
  moves: string;
  timeMs: number;
}

export const parseDailyResultInput = (body: Record<string, unknown>): DailyResultInput => {
  const moves = body.moves;
  if (
    typeof moves !== "string" ||
    moves.length === 0 ||
    moves.length % 3 !== 0 ||
    moves.length > MAX_DAILY_MOVES * 3 ||
    !MOVE_TEXT.test(moves)
  ) {
    throw invalid(`moves must be an encoded move list of 1 to ${MAX_DAILY_MOVES} moves`);
  }
  if (typeof body.date !== "string") throw invalid("date must be a YYYY-MM-DD string");
  return {
    date: body.date,
    variant: parseVariant(body.variant),
    moves,
    timeMs: integer(body.timeMs, "timeMs", 0, 2_000_000_000),
  };
};

export const parseLeaderboardLimit = (raw: string | undefined): number => {
  if (raw === undefined) return DEFAULT_LEADERBOARD_LIMIT;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LEADERBOARD_LIMIT) {
    throw invalid(`limit must be an integer between 1 and ${MAX_LEADERBOARD_LIMIT}`);
  }
  return limit;
};
