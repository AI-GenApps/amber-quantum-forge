import {
  and,
  asc,
  count,
  db,
  eq,
  solitaireDailyResults,
  solitairePlayers,
  solitaireSaves,
  sql,
} from "@repo/db";
import type { VariantId } from "@web-games/solitaire-core";
import type {
  SolitaireDailyResultRecord,
  SolitaireLeaderboardRow,
  SolitairePlayerRecord,
  SolitaireSaveRecord,
} from "./contracts";
import type { LeaderboardPage, SaveWriteOutcome, SolitaireStore } from "./store";

type ResultRow = typeof solitaireDailyResults.$inferSelect;

const toResult = (row: ResultRow): SolitaireDailyResultRecord => ({
  ...row,
  variant: row.variant as VariantId,
});

const toSave = (row: typeof solitaireSaves.$inferSelect): SolitaireSaveRecord => ({ ...row });

/** Postgres implementation: every write is one statement, deletion is one transaction. */
export class DrizzleSolitaireStore implements SolitaireStore {
  async getPlayer(uid: string): Promise<SolitairePlayerRecord | null> {
    const [row] = await db
      .select()
      .from(solitairePlayers)
      .where(eq(solitairePlayers.uid, uid))
      .limit(1);
    return row ?? null;
  }

  async insertPlayerIfMissing(player: SolitairePlayerRecord): Promise<SolitairePlayerRecord> {
    await db.insert(solitairePlayers).values(player).onConflictDoNothing();
    const stored = await this.getPlayer(player.uid);
    if (!stored) throw new Error("solitaire player insert failed");
    return stored;
  }

  async updateDisplayName(
    uid: string,
    displayName: string,
    now: Date,
  ): Promise<SolitairePlayerRecord | null> {
    const [row] = await db
      .update(solitairePlayers)
      .set({ displayName, updatedAt: now })
      .where(eq(solitairePlayers.uid, uid))
      .returning();
    return row ?? null;
  }

  async getSave(uid: string): Promise<SolitaireSaveRecord | null> {
    const [row] = await db
      .select()
      .from(solitaireSaves)
      .where(eq(solitaireSaves.uid, uid))
      .limit(1);
    return row ? toSave(row) : null;
  }

  async writeSave(
    uid: string,
    baseRevision: number,
    schemaVersion: number,
    payload: unknown,
    now: Date,
  ): Promise<SaveWriteOutcome> {
    let written: typeof solitaireSaves.$inferSelect | undefined;
    if (baseRevision === 0) {
      [written] = await db
        .insert(solitaireSaves)
        .values({ uid, schemaVersion, payload, revision: 1, updatedAt: now })
        .onConflictDoNothing()
        .returning();
    } else {
      [written] = await db
        .update(solitaireSaves)
        .set({ schemaVersion, payload, revision: baseRevision + 1, updatedAt: now })
        .where(and(eq(solitaireSaves.uid, uid), eq(solitaireSaves.revision, baseRevision)))
        .returning();
    }
    if (written) return { ok: true, record: toSave(written) };
    return { ok: false, current: await this.getSave(uid) };
  }

  async getDailyResult(
    uid: string,
    date: string,
    variant: string,
  ): Promise<SolitaireDailyResultRecord | null> {
    const [row] = await db
      .select()
      .from(solitaireDailyResults)
      .where(
        and(
          eq(solitaireDailyResults.uid, uid),
          eq(solitaireDailyResults.date, date),
          eq(solitaireDailyResults.variant, variant),
        ),
      )
      .limit(1);
    return row ? toResult(row) : null;
  }

  async insertDailyResult(result: SolitaireDailyResultRecord): Promise<boolean> {
    const inserted = await db
      .insert(solitaireDailyResults)
      .values(result)
      .onConflictDoNothing()
      .returning({ uid: solitaireDailyResults.uid });
    return inserted.length > 0;
  }

  async leaderboard(
    date: string,
    variant: string,
    limit: number,
    uid: string,
  ): Promise<LeaderboardPage> {
    const t = solitaireDailyResults;
    const board = and(eq(t.date, date), eq(t.variant, variant));
    const [totalRow] = await db.select({ total: count() }).from(t).where(board);
    const top = await db
      .select({
        uid: t.uid,
        displayName: solitairePlayers.displayName,
        moves: t.moves,
        timeMs: t.timeMs,
        score: t.score,
      })
      .from(t)
      .leftJoin(solitairePlayers, eq(solitairePlayers.uid, t.uid))
      .where(board)
      .orderBy(asc(t.moves), asc(t.timeMs), asc(t.createdAt), asc(t.uid))
      .limit(limit);
    const toRow = (row: (typeof top)[number], index: number): SolitaireLeaderboardRow => ({
      rank: index + 1,
      uid: row.uid,
      displayName: row.displayName ?? "Player",
      moves: row.moves,
      timeMs: row.timeMs,
      score: row.score,
    });
    const entries = top.map(toRow);
    let you = entries.find((row) => row.uid === uid) ?? null;
    if (!you) {
      const [mine] = await db
        .select({
          displayName: solitairePlayers.displayName,
          moves: t.moves,
          timeMs: t.timeMs,
          score: t.score,
        })
        .from(t)
        .leftJoin(solitairePlayers, eq(solitairePlayers.uid, t.uid))
        .where(and(board, eq(t.uid, uid)))
        .limit(1);
      if (mine) {
        // Rows strictly before the caller's own row in leaderboard order (compared inside SQL,
        // so timestamp precision never round-trips through JavaScript).
        const [ahead] = await db
          .select({ ahead: count() })
          .from(t)
          .where(
            and(
              board,
              sql`(${t.moves}, ${t.timeMs}, ${t.createdAt}, ${t.uid}) < (select m.moves, m.time_ms, m.created_at, m.uid from solitaire_daily_results m where m.uid = ${uid} and m.date = ${date} and m.variant = ${variant})`,
            ),
          );
        you = {
          rank: (ahead?.ahead ?? 0) + 1,
          uid,
          displayName: mine.displayName ?? "Player",
          moves: mine.moves,
          timeMs: mine.timeMs,
          score: mine.score,
        };
      }
    }
    return { total: totalRow?.total ?? 0, entries, you };
  }

  async deleteAll(uid: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.delete(solitaireDailyResults).where(eq(solitaireDailyResults.uid, uid));
      await tx.delete(solitaireSaves).where(eq(solitaireSaves.uid, uid));
      await tx.delete(solitairePlayers).where(eq(solitairePlayers.uid, uid));
    });
  }
}
