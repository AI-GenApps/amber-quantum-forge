import {
  dailyDeal,
  dateFromUtcMs,
  dayNumber,
  formatDate,
  parseDate,
  replay,
  SAVE_VERSION,
  type VariantId,
} from "@web-games/solitaire-core";
import {
  DAILY_GRACE_DAYS,
  MAX_TIME_MS,
  MIN_MS_PER_MOVE,
  MIN_TIME_MS,
  type SolitaireDailyResultRecord,
  type SolitaireLeaderboardEntryWire,
  type SolitaireLeaderboardRow,
  type SolitaireLeaderboardWire,
  type SolitairePlayerRecord,
  type SolitaireProfileWire,
  type SolitaireSaveRecord,
  type SolitaireSaveWire,
} from "./contracts";
import { SolitaireError } from "./errors";
import type { SolitaireStore } from "./store";
import { type DailyResultInput, parseDisplayName, type SaveInput } from "./validation";

export interface SolitaireServiceOptions {
  store: SolitaireStore;
  now?: () => number;
  random?: () => number;
}

const profileWire = (player: SolitairePlayerRecord): SolitaireProfileWire => ({
  displayName: player.displayName,
  createdAt: player.createdAt.toISOString(),
});

export const saveWire = (record: SolitaireSaveRecord): SolitaireSaveWire => ({
  revision: record.revision,
  schemaVersion: record.schemaVersion,
  payload: record.payload,
  updatedAt: record.updatedAt.toISOString(),
});

const entryWire = (row: SolitaireLeaderboardRow, uid: string): SolitaireLeaderboardEntryWire => ({
  rank: row.rank,
  displayName: row.displayName,
  moves: row.moves,
  timeMs: row.timeMs,
  score: row.score,
  you: row.uid === uid,
});

const rejected = (message: string, extra: Record<string, unknown> = {}): SolitaireError =>
  new SolitaireError(422, "solitaire_result_rejected", message, extra);

/** Everything the Solitaire HTTP routes do, on top of a `SolitaireStore`. */
export class SolitaireService {
  private readonly store: SolitaireStore;
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(options: SolitaireServiceOptions) {
    this.store = options.store;
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
  }

  /** The UTC day (`YYYY-MM-DD`) the daily deal is on right now. */
  today(): string {
    return formatDate(dateFromUtcMs(this.now()));
  }

  // ---- profile -----------------------------------------------------------

  private async ensurePlayer(uid: string): Promise<SolitairePlayerRecord> {
    const existing = await this.store.getPlayer(uid);
    if (existing) return existing;
    const at = new Date(this.now());
    const digits = String(Math.floor(this.random() * 10000)).padStart(4, "0");
    return this.store.insertPlayerIfMissing({
      uid,
      displayName: `Player${digits}`,
      createdAt: at,
      updatedAt: at,
    });
  }

  async getProfile(uid: string): Promise<SolitaireProfileWire> {
    return profileWire(await this.ensurePlayer(uid));
  }

  async setDisplayName(uid: string, body: Record<string, unknown>): Promise<SolitaireProfileWire> {
    const displayName = parseDisplayName(body);
    await this.ensurePlayer(uid);
    const updated = await this.store.updateDisplayName(uid, displayName, new Date(this.now()));
    if (!updated) throw new SolitaireError(404, "solitaire_unavailable", "Profile not found");
    return profileWire(updated);
  }

  // ---- save --------------------------------------------------------------

  /** The stored save, or null when this account has none yet (revision 0). */
  async getSave(uid: string): Promise<SolitaireSaveWire | null> {
    const record = await this.store.getSave(uid);
    return record ? saveWire(record) : null;
  }

  async putSave(uid: string, input: SaveInput): Promise<SolitaireSaveWire> {
    const outcome = await this.store.writeSave(
      uid,
      input.baseRevision,
      SAVE_VERSION,
      input.save,
      new Date(this.now()),
    );
    if (outcome.ok) return saveWire(outcome.record);
    throw new SolitaireError(
      409,
      "solitaire_save_conflict",
      "The cloud save changed since this device last synced; merge it and retry",
      { server: outcome.current ? saveWire(outcome.current) : null },
    );
  }

  // ---- daily -------------------------------------------------------------

  async submitDaily(uid: string, input: DailyResultInput) {
    const parsed = parseDate(input.date);
    if (parsed === null || formatDate(parsed) !== input.date) {
      throw new SolitaireError(400, "solitaire_invalid_request", "date must be a valid YYYY-MM-DD");
    }
    const age = dayNumber(dateFromUtcMs(this.now())) - dayNumber(parsed);
    if (age < 0 || age > DAILY_GRACE_DAYS) {
      throw new SolitaireError(
        422,
        "solitaire_daily_unavailable",
        "That daily deal is not open for leaderboard results",
      );
    }
    const deal = dailyDeal(input.variant, parsed);
    if (deal === null) {
      throw new SolitaireError(
        422,
        "solitaire_daily_unavailable",
        "No daily deal for that variant",
      );
    }
    const existing = await this.store.getDailyResult(uid, input.date, input.variant);
    if (existing) throw await this.duplicate(uid, existing);

    const played = replay(deal.deal, input.moves);
    if (!played.ok) {
      throw rejected("The move list is not a legal game on today's deal", {
        reason: played.error.code,
        index: played.error.index,
      });
    }
    if (!played.won) throw rejected("The move list does not win the deal", { reason: "not-won" });
    const minTime = Math.max(MIN_TIME_MS, played.moves * MIN_MS_PER_MOVE);
    if (input.timeMs < minTime || input.timeMs > MAX_TIME_MS) {
      throw rejected("The time is not plausible for that move list", { reason: "time" });
    }

    await this.ensurePlayer(uid);
    const result: SolitaireDailyResultRecord = {
      uid,
      date: input.date,
      variant: input.variant,
      seed: deal.deal.seed,
      moves: played.moves,
      timeMs: input.timeMs,
      score: played.score,
      moveList: input.moves,
      createdAt: new Date(this.now()),
    };
    if (!(await this.store.insertDailyResult(result))) {
      const raced = await this.store.getDailyResult(uid, input.date, input.variant);
      throw await this.duplicate(uid, raced ?? result);
    }
    const board = await this.leaderboard(uid, input.date, input.variant, 1);
    return {
      result: {
        date: input.date,
        variant: input.variant,
        moves: result.moves,
        timeMs: result.timeMs,
        score: result.score,
      },
      rank: board.you?.rank ?? null,
      total: board.total,
    };
  }

  private async duplicate(
    uid: string,
    existing: SolitaireDailyResultRecord,
  ): Promise<SolitaireError> {
    const board = await this.leaderboard(uid, existing.date, existing.variant, 1);
    return new SolitaireError(
      409,
      "solitaire_daily_already_submitted",
      "A result for this daily deal was already submitted",
      {
        result: {
          date: existing.date,
          variant: existing.variant,
          moves: existing.moves,
          timeMs: existing.timeMs,
          score: existing.score,
        },
        rank: board.you?.rank ?? null,
      },
    );
  }

  async leaderboard(
    uid: string,
    date: string,
    variant: VariantId,
    limit: number,
  ): Promise<SolitaireLeaderboardWire> {
    const page = await this.store.leaderboard(date, variant, limit, uid);
    return {
      date,
      variant,
      total: page.total,
      entries: page.entries.map((row) => entryWire(row, uid)),
      you: page.you ? entryWire(page.you, uid) : null,
    };
  }

  /** Validates the `date` query of the leaderboard: a real UTC day, not in the future. */
  leaderboardDate(raw: string | undefined): string {
    const date = raw ?? this.today();
    const parsed = parseDate(date);
    if (parsed === null || dayNumber(parsed) > dayNumber(dateFromUtcMs(this.now()))) {
      throw new SolitaireError(
        400,
        "solitaire_invalid_request",
        "date must be a valid YYYY-MM-DD that is not in the future",
      );
    }
    return date;
  }

  // ---- account -----------------------------------------------------------

  deleteAccount(uid: string): Promise<void> {
    return this.store.deleteAll(uid);
  }
}
