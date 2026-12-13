import type {
  SolitaireDailyResultRecord,
  SolitaireLeaderboardRow,
  SolitairePlayerRecord,
  SolitaireSaveRecord,
} from "./contracts";
import type { LeaderboardPage, SaveWriteOutcome, SolitaireStore } from "./store";

const dailyKey = (uid: string, date: string, variant: string): string =>
  `${uid}|${date}|${variant}`;

/** Leaderboard order: fewest moves, fastest, earliest submitted, then uid as a stable tiebreak. */
export const compareResults = (
  a: SolitaireDailyResultRecord,
  b: SolitaireDailyResultRecord,
): number =>
  a.moves - b.moves ||
  a.timeMs - b.timeMs ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);

export class InMemorySolitaireStore implements SolitaireStore {
  readonly players = new Map<string, SolitairePlayerRecord>();
  readonly saves = new Map<string, SolitaireSaveRecord>();
  readonly results = new Map<string, SolitaireDailyResultRecord>();

  async getPlayer(uid: string): Promise<SolitairePlayerRecord | null> {
    const player = this.players.get(uid);
    return player ? { ...player } : null;
  }

  async insertPlayerIfMissing(player: SolitairePlayerRecord): Promise<SolitairePlayerRecord> {
    const existing = this.players.get(player.uid);
    if (existing) return { ...existing };
    this.players.set(player.uid, { ...player });
    return { ...player };
  }

  async updateDisplayName(
    uid: string,
    displayName: string,
    now: Date,
  ): Promise<SolitairePlayerRecord | null> {
    const existing = this.players.get(uid);
    if (!existing) return null;
    const updated = { ...existing, displayName, updatedAt: now };
    this.players.set(uid, updated);
    return { ...updated };
  }

  async getSave(uid: string): Promise<SolitaireSaveRecord | null> {
    const save = this.saves.get(uid);
    return save ? { ...save } : null;
  }

  async writeSave(
    uid: string,
    baseRevision: number,
    schemaVersion: number,
    payload: unknown,
    now: Date,
  ): Promise<SaveWriteOutcome> {
    const current = this.saves.get(uid) ?? null;
    if ((current?.revision ?? 0) !== baseRevision) {
      return { ok: false, current: current ? { ...current } : null };
    }
    const record: SolitaireSaveRecord = {
      uid,
      schemaVersion,
      payload,
      revision: baseRevision + 1,
      updatedAt: now,
    };
    this.saves.set(uid, record);
    return { ok: true, record: { ...record } };
  }

  async getDailyResult(
    uid: string,
    date: string,
    variant: string,
  ): Promise<SolitaireDailyResultRecord | null> {
    const row = this.results.get(dailyKey(uid, date, variant));
    return row ? { ...row } : null;
  }

  async insertDailyResult(result: SolitaireDailyResultRecord): Promise<boolean> {
    const key = dailyKey(result.uid, result.date, result.variant);
    if (this.results.has(key)) return false;
    this.results.set(key, { ...result });
    return true;
  }

  async leaderboard(
    date: string,
    variant: string,
    limit: number,
    uid: string,
  ): Promise<LeaderboardPage> {
    const rows = [...this.results.values()]
      .filter((row) => row.date === date && row.variant === variant)
      .sort(compareResults);
    const toRow = (row: SolitaireDailyResultRecord, index: number): SolitaireLeaderboardRow => ({
      rank: index + 1,
      uid: row.uid,
      displayName: this.players.get(row.uid)?.displayName ?? "Player",
      moves: row.moves,
      timeMs: row.timeMs,
      score: row.score,
    });
    const ranked = rows.map(toRow);
    return {
      total: rows.length,
      entries: ranked.slice(0, limit),
      you: ranked.find((row) => row.uid === uid) ?? null,
    };
  }

  async deleteAll(uid: string): Promise<void> {
    this.players.delete(uid);
    this.saves.delete(uid);
    for (const [key, row] of this.results) if (row.uid === uid) this.results.delete(key);
  }
}
