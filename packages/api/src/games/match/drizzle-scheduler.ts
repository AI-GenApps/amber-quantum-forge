import { and, asc, db, eq, inArray, lt, lte, matchDeadlines, sql } from "@repo/db";
import type { DeadlineKey, DeadlineRef, MatchScheduler } from "@repo/match-core";
import type { ClaimedDeadline, ClaimOptions, DeadlineStore } from "./deadline-store";
import { type MatchExecutor, parseInstant } from "./types";

type DeadlineRow = typeof matchDeadlines.$inferSelect;

function toRef(row: DeadlineRow): DeadlineRef {
  return {
    gameId: row.gameId,
    kind: row.kind as DeadlineRef["kind"],
    id: row.subjectId,
    dueAt: row.dueAt.toISOString(),
    version: row.version,
  };
}

function keyWhere(key: DeadlineKey) {
  return and(
    eq(matchDeadlines.gameId, key.gameId),
    eq(matchDeadlines.kind, key.kind),
    eq(matchDeadlines.subjectId, key.id),
  );
}

/**
 * Writes `match_deadlines` inside the caller's transaction. An upsert never moves a deadline's
 * version backwards: a write that carries an older version than the stored row is ignored, so a
 * late writer cannot undo a newer deadline another transaction has already stored.
 */
export class DrizzleMatchScheduler implements MatchScheduler<MatchExecutor> {
  async upsert(tx: MatchExecutor, ref: DeadlineRef): Promise<void> {
    const dueAt = parseInstant(ref.dueAt, "DrizzleMatchScheduler.upsert dueAt");
    await tx
      .insert(matchDeadlines)
      .values({
        gameId: ref.gameId,
        kind: ref.kind,
        subjectId: ref.id,
        dueAt,
        version: ref.version,
      })
      .onConflictDoUpdate({
        target: [matchDeadlines.gameId, matchDeadlines.kind, matchDeadlines.subjectId],
        set: { dueAt, version: ref.version, updatedAt: new Date() },
        setWhere: sql`excluded."version" >= ${matchDeadlines.version}`,
      });
  }

  async clear(tx: MatchExecutor, key: DeadlineKey): Promise<void> {
    await tx.delete(matchDeadlines).where(keyWhere(key));
  }
}

/** `DeadlineStore` over the real table. */
export class DrizzleDeadlineStore implements DeadlineStore {
  constructor(
    private readonly database: typeof db = db,
    private readonly scheduler: MatchScheduler<MatchExecutor> = new DrizzleMatchScheduler(),
  ) {}

  async find(key: DeadlineKey): Promise<DeadlineRef | null> {
    const [row] = await this.database.select().from(matchDeadlines).where(keyWhere(key)).limit(1);
    return row ? toRef(row) : null;
  }

  async apply(key: DeadlineKey, next: DeadlineRef | null, observedVersion: number): Promise<void> {
    await this.database.transaction(async (tx) => {
      if (next) {
        await this.scheduler.upsert(tx, next);
        return;
      }
      // Only remove the row the handler saw: a newer deadline stored since then survives.
      await tx
        .delete(matchDeadlines)
        .where(and(keyWhere(key), lte(matchDeadlines.version, observedVersion)));
    });
  }

  async claimOverdue(options: ClaimOptions): Promise<ClaimedDeadline | null> {
    if (options.gameIds.length === 0) return null;
    const cutoff = new Date(options.nowMs - options.overdueMs);
    const leaseUntil = new Date(options.nowMs + options.leaseMs);
    return this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(matchDeadlines)
        .where(
          and(
            lt(matchDeadlines.dueAt, cutoff),
            inArray(matchDeadlines.gameId, [...options.gameIds]),
          ),
        )
        .orderBy(asc(matchDeadlines.dueAt))
        .limit(1)
        .for("update", { skipLocked: true });
      if (!row) return null;
      await tx
        .update(matchDeadlines)
        .set({ dueAt: leaseUntil, updatedAt: new Date(options.nowMs) })
        .where(
          keyWhere({
            gameId: row.gameId,
            kind: row.kind as DeadlineRef["kind"],
            id: row.subjectId,
          }),
        );
      return { ref: toRef(row), leaseUntil: leaseUntil.toISOString() };
    });
  }
}
