import type {
  ArcadeProfile,
  ArcadeSaveRecord,
  DailySubmitResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  SocialProvider,
} from "@web-games/arcade-contract";
import { ApiError } from "./http";

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

const bad = (what: string): ApiError =>
  new ApiError(502, "bad_answer", `The server sent an unexpected ${what}`);

const PROVIDERS: readonly SocialProvider[] = ["apple", "google"];

/**
 * The server wraps the profile as `{ profile }`; a bare profile is accepted too. Throws `ApiError`
 * (502 `bad_answer`) for anything that is not a profile.
 */
export const parseProfile = (answer: unknown): ArcadeProfile => {
  const value = isRow(answer) && isRow(answer.profile) ? answer.profile : answer;
  if (!isRow(value)) throw bad("profile");
  const { gameId, uid, displayName, linkedProviders, createdAt } = value;
  if (typeof gameId !== "string" || typeof uid !== "string") throw bad("profile");
  const linked = Array.isArray(linkedProviders)
    ? PROVIDERS.filter((provider) => linkedProviders.includes(provider))
    : [];
  return {
    gameId,
    uid,
    displayName: typeof displayName === "string" ? displayName : null,
    linkedProviders: linked,
    createdAt: typeof createdAt === "string" ? createdAt : "",
  };
};

/** The cloud save of an answer, or null when it is not one. */
export const readSaveRecord = (value: unknown): ArcadeSaveRecord | null => {
  if (!isRow(value)) return null;
  const revision = num(value.revision);
  const version = num(value.version);
  if (revision === null || version === null || value.payload === undefined) return null;
  return {
    revision,
    version,
    payload: value.payload,
    updatedAt: str(value.updatedAt) ?? "",
  };
};

/** `{ save: null }` is a player without a cloud save yet. */
export const parseGetSave = (value: unknown): ArcadeSaveRecord | null => {
  if (!isRow(value) || !("save" in value)) throw bad("save answer");
  if (value.save === null) return null;
  const record = readSaveRecord(value.save);
  if (record === null) throw bad("save");
  return record;
};

export const parseDailyResponse = (value: unknown): DailySubmitResponse => {
  if (!isRow(value)) throw bad("daily answer");
  const { accepted, date, score, best, movesCount, finished, improved, rank } = value;
  if (
    typeof accepted !== "boolean" ||
    typeof date !== "string" ||
    num(score) === null ||
    num(best) === null ||
    num(movesCount) === null
  ) {
    throw bad("daily answer");
  }
  return {
    accepted,
    date,
    score: score as number,
    best: best as number,
    movesCount: movesCount as number,
    finished: finished === true,
    improved: improved === true,
    rank: num(rank),
  };
};

const readEntry = (value: unknown): LeaderboardEntry | null => {
  if (!isRow(value)) return null;
  const rank = num(value.rank);
  const score = num(value.score);
  if (rank === null || score === null) return null;
  return {
    rank,
    displayName: str(value.displayName) ?? "",
    score,
    best: num(value.best) ?? 0,
    movesCount: num(value.movesCount) ?? 0,
    isMe: value.isMe === true,
  };
};

/** Entries that are not rows are dropped; a missing `entries` list is a bad answer. */
export const parseLeaderboard = (value: unknown): LeaderboardResponse => {
  if (!isRow(value) || !Array.isArray(value.entries) || typeof value.date !== "string") {
    throw bad("leaderboard");
  }
  const entries = value.entries.flatMap((entry) => readEntry(entry) ?? []);
  return {
    gameId: str(value.gameId) ?? "",
    date: value.date,
    entries,
    total: num(value.total) ?? entries.length,
    me: readEntry(value.me),
  };
};
