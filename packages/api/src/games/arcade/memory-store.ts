import {
  type ArcadePlayerRecord,
  type ArcadeSaveRow,
  type ArcadeStore,
  compareResults,
  type DailyResultRow,
  type LeaderboardPage,
  type PutSaveOutcome,
  type SubmitDailyOutcome,
} from "./store";

const key = (uid: string, gameId: string): string => `${uid}\u0000${gameId}`;

export class InMemoryArcadeStore implements ArcadeStore {
  private readonly players = new Map<string, ArcadePlayerRecord>();
  private readonly saves = new Map<string, ArcadeSaveRow>();
  private readonly daily = new Map<string, DailyResultRow>();

  async ensurePlayer(uid: string, gameId: string, now: Date): Promise<ArcadePlayerRecord> {
    const existing = this.players.get(key(uid, gameId));
    if (existing) return existing;
    const created = { uid, gameId, displayName: null, createdAt: now, updatedAt: now };
    this.players.set(key(uid, gameId), created);
    return created;
  }

  async setDisplayName(
    uid: string,
    gameId: string,
    displayName: string | null,
    now: Date,
  ): Promise<ArcadePlayerRecord> {
    const current = await this.ensurePlayer(uid, gameId, now);
    const next = { ...current, displayName, updatedAt: now };
    this.players.set(key(uid, gameId), next);
    return next;
  }

  async getSave(uid: string, gameId: string): Promise<ArcadeSaveRow | null> {
    return this.saves.get(key(uid, gameId)) ?? null;
  }

  async putSave(
    uid: string,
    gameId: string,
    baseRevision: number,
    save: { saveVersion: number; payload: unknown },
    now: Date,
  ): Promise<PutSaveOutcome> {
    const current = this.saves.get(key(uid, gameId)) ?? null;
    if ((current?.revision ?? 0) !== baseRevision) return { status: "conflict", save: current };
    const next: ArcadeSaveRow = {
      revision: baseRevision + 1,
      saveVersion: save.saveVersion,
      // A copy, like a database round trip: later mutation by the caller cannot change the store.
      payload: JSON.parse(JSON.stringify(save.payload)),
      updatedAt: now,
    };
    this.saves.set(key(uid, gameId), next);
    return { status: "ok", save: next };
  }

  private dayKey(uid: string, gameId: string, date: string): string {
    return `${key(uid, gameId)}\u0000${date}`;
  }

  async submitDaily(result: DailyResultRow): Promise<SubmitDailyOutcome> {
    const k = this.dayKey(result.uid, result.gameId, result.date);
    const existing = this.daily.get(k);
    if (existing && existing.score >= result.score) return { status: "kept", result: existing };
    this.daily.set(k, result);
    return { status: existing ? "improved" : "created", result };
  }

  async getDaily(uid: string, gameId: string, date: string): Promise<DailyResultRow | null> {
    return this.daily.get(this.dayKey(uid, gameId, date)) ?? null;
  }

  private board(gameId: string, date: string): DailyResultRow[] {
    return [...this.daily.values()]
      .filter((row) => row.gameId === gameId && row.date === date)
      .sort(compareResults);
  }

  async leaderboard(gameId: string, date: string, limit: number): Promise<LeaderboardPage> {
    const rows = this.board(gameId, date);
    return {
      total: rows.length,
      entries: rows.slice(0, limit).map((row) => ({
        ...row,
        displayName: this.players.get(key(row.uid, gameId))?.displayName ?? null,
      })),
    };
  }

  async rankOf(uid: string, gameId: string, date: string): Promise<number | null> {
    const index = this.board(gameId, date).findIndex((row) => row.uid === uid);
    return index < 0 ? null : index + 1;
  }

  async deletePlayerData(uid: string, gameId?: string): Promise<void> {
    const matches = (rowUid: string, rowGame: string) =>
      rowUid === uid && (gameId === undefined || rowGame === gameId);
    for (const [k, row] of this.players) if (matches(row.uid, row.gameId)) this.players.delete(k);
    for (const k of [...this.saves.keys()]) {
      const [rowUid, rowGame] = k.split("\u0000") as [string, string];
      if (matches(rowUid, rowGame)) this.saves.delete(k);
    }
    for (const [k, row] of this.daily) if (matches(row.uid, row.gameId)) this.daily.delete(k);
  }

  async hasAnyData(uid: string): Promise<boolean> {
    const startsWithUid = (k: string) => k.startsWith(`${uid}\u0000`);
    return (
      [...this.players.keys()].some(startsWithUid) ||
      [...this.saves.keys()].some(startsWithUid) ||
      [...this.daily.keys()].some(startsWithUid)
    );
  }
}
