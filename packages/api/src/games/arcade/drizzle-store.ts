import {
  and,
  arcadeDailyResults,
  arcadePlayers,
  arcadeSaves,
  asc,
  count,
  db,
  desc,
  eq,
  gt,
  lt,
  or,
  sql,
} from "@repo/db";
import type {
  ArcadePlayerRecord,
  ArcadeSaveRow,
  ArcadeStore,
  DailyEntryRow,
  DailyResultRow,
  LeaderboardPage,
  PutSaveOutcome,
  SubmitDailyOutcome,
} from "./store";

type SaveRow = typeof arcadeSaves.$inferSelect;
type DailyRow = typeof arcadeDailyResults.$inferSelect;

const toSave = (row: SaveRow): ArcadeSaveRow => ({
  revision: row.revision,
  saveVersion: row.saveVersion,
  payload: row.payload,
  updatedAt: row.updatedAt,
});

const toDaily = (row: DailyRow): DailyResultRow => ({ ...row });

export class DrizzleArcadeStore implements ArcadeStore {
  async ensurePlayer(uid: string, gameId: string, now: Date): Promise<ArcadePlayerRecord> {
    await db
      .insert(arcadePlayers)
      .values({ uid, gameId, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    const [row] = await db
      .select()
      .from(arcadePlayers)
      .where(and(eq(arcadePlayers.uid, uid), eq(arcadePlayers.gameId, gameId)))
      .limit(1);
    if (!row) throw new Error("arcade player row missing after insert");
    return row;
  }

  async setDisplayName(
    uid: string,
    gameId: string,
    displayName: string | null,
    now: Date,
  ): Promise<ArcadePlayerRecord> {
    const [row] = await db
      .insert(arcadePlayers)
      .values({ uid, gameId, displayName, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: [arcadePlayers.uid, arcadePlayers.gameId],
        set: { displayName, updatedAt: now },
      })
      .returning();
    if (!row) throw new Error("arcade player upsert returned no row");
    return row;
  }

  async getSave(uid: string, gameId: string): Promise<ArcadeSaveRow | null> {
    const [row] = await db
      .select()
      .from(arcadeSaves)
      .where(and(eq(arcadeSaves.uid, uid), eq(arcadeSaves.gameId, gameId)))
      .limit(1);
    return row ? toSave(row) : null;
  }

  async putSave(
    uid: string,
    gameId: string,
    baseRevision: number,
    save: { saveVersion: number; payload: unknown },
    now: Date,
  ): Promise<PutSaveOutcome> {
    // Both branches are single statements, so two devices racing on the same revision cannot
    // both win: the loser's statement matches no row and reports the conflict.
    const written =
      baseRevision === 0
        ? await db
            .insert(arcadeSaves)
            .values({
              uid,
              gameId,
              revision: 1,
              saveVersion: save.saveVersion,
              payload: save.payload,
              updatedAt: now,
            })
            .onConflictDoNothing()
            .returning()
        : await db
            .update(arcadeSaves)
            .set({
              revision: baseRevision + 1,
              saveVersion: save.saveVersion,
              payload: save.payload,
              updatedAt: now,
            })
            .where(
              and(
                eq(arcadeSaves.uid, uid),
                eq(arcadeSaves.gameId, gameId),
                eq(arcadeSaves.revision, baseRevision),
              ),
            )
            .returning();
    const [row] = written;
    if (row) return { status: "ok", save: toSave(row) };
    return { status: "conflict", save: await this.getSave(uid, gameId) };
  }

  async submitDaily(result: DailyResultRow): Promise<SubmitDailyOutcome> {
    // One statement per outcome, again race-free: insert when absent, else replace only a lower score.
    const [created] = await db
      .insert(arcadeDailyResults)
      .values(result)
      .onConflictDoNothing()
      .returning();
    if (created) return { status: "created", result: toDaily(created) };
    const [improved] = await db
      .update(arcadeDailyResults)
      .set({
        seed: result.seed,
        moves: result.moves,
        score: result.score,
        best: result.best,
        movesCount: result.movesCount,
        createdAt: result.createdAt,
      })
      .where(
        and(
          eq(arcadeDailyResults.uid, result.uid),
          eq(arcadeDailyResults.gameId, result.gameId),
          eq(arcadeDailyResults.date, result.date),
          lt(arcadeDailyResults.score, result.score),
        ),
      )
      .returning();
    if (improved) return { status: "improved", result: toDaily(improved) };
    const existing = await this.getDaily(result.uid, result.gameId, result.date);
    if (!existing) throw new Error("arcade daily result vanished during submit");
    return { status: "kept", result: existing };
  }

  async getDaily(uid: string, gameId: string, date: string): Promise<DailyResultRow | null> {
    const [row] = await db
      .select()
      .from(arcadeDailyResults)
      .where(
        and(
          eq(arcadeDailyResults.uid, uid),
          eq(arcadeDailyResults.gameId, gameId),
          eq(arcadeDailyResults.date, date),
        ),
      )
      .limit(1);
    return row ? toDaily(row) : null;
  }

  async leaderboard(gameId: string, date: string, limit: number): Promise<LeaderboardPage> {
    const board = and(eq(arcadeDailyResults.gameId, gameId), eq(arcadeDailyResults.date, date));
    const rows = await db
      .select({ result: arcadeDailyResults, displayName: arcadePlayers.displayName })
      .from(arcadeDailyResults)
      .leftJoin(
        arcadePlayers,
        and(
          eq(arcadePlayers.uid, arcadeDailyResults.uid),
          eq(arcadePlayers.gameId, arcadeDailyResults.gameId),
        ),
      )
      .where(board)
      .orderBy(
        desc(arcadeDailyResults.score),
        asc(arcadeDailyResults.movesCount),
        asc(arcadeDailyResults.createdAt),
        asc(arcadeDailyResults.uid),
      )
      .limit(limit);
    const [totals] = await db.select({ value: count() }).from(arcadeDailyResults).where(board);
    return {
      total: totals?.value ?? 0,
      entries: rows.map((row): DailyEntryRow => ({ ...row.result, displayName: row.displayName })),
    };
  }

  async rankOf(uid: string, gameId: string, date: string): Promise<number | null> {
    const mine = await this.getDaily(uid, gameId, date);
    if (!mine) return null;
    const t = arcadeDailyResults;
    const [ahead] = await db
      .select({ value: count() })
      .from(t)
      .where(
        and(
          eq(t.gameId, gameId),
          eq(t.date, date),
          or(
            gt(t.score, mine.score),
            and(eq(t.score, mine.score), lt(t.movesCount, mine.movesCount)),
            and(
              eq(t.score, mine.score),
              eq(t.movesCount, mine.movesCount),
              lt(t.createdAt, mine.createdAt),
            ),
            and(
              eq(t.score, mine.score),
              eq(t.movesCount, mine.movesCount),
              eq(t.createdAt, mine.createdAt),
              lt(t.uid, mine.uid),
            ),
          ),
        ),
      );
    return (ahead?.value ?? 0) + 1;
  }

  async deletePlayerData(uid: string, gameId?: string): Promise<void> {
    await db.transaction(async (tx) => {
      const scope = (
        table: typeof arcadePlayers | typeof arcadeSaves | typeof arcadeDailyResults,
      ) =>
        gameId === undefined
          ? eq(table.uid, uid)
          : and(eq(table.uid, uid), eq(table.gameId, gameId));
      await tx.delete(arcadeDailyResults).where(scope(arcadeDailyResults));
      await tx.delete(arcadeSaves).where(scope(arcadeSaves));
      await tx.delete(arcadePlayers).where(scope(arcadePlayers));
    });
  }

  async hasAnyData(uid: string): Promise<boolean> {
    const found = await db.execute(sql`
      SELECT 1 AS found FROM (
        SELECT uid FROM ${arcadePlayers} WHERE uid = ${uid}
        UNION ALL SELECT uid FROM ${arcadeSaves} WHERE uid = ${uid}
        UNION ALL SELECT uid FROM ${arcadeDailyResults} WHERE uid = ${uid}
      ) AS rows LIMIT 1
    `);
    return found.length > 0;
  }
}
