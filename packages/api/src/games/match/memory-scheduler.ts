import type { DeadlineKey, DeadlineRef, MatchScheduler } from "@repo/match-core";
import type { ClaimedDeadline, ClaimOptions, DeadlineStore } from "./deadline-store";

/// In-memory scheduler and deadline store for tests. Mirrors the Drizzle semantics, including the
/// claim lease. The transaction argument is ignored.

const keyOf = (key: DeadlineKey): string => `${key.gameId}\u0000${key.kind}\u0000${key.id}`;

export class MemoryMatchScheduler implements MatchScheduler<unknown>, DeadlineStore {
  private readonly rows = new Map<string, DeadlineRef>();

  async upsert(_tx: unknown, ref: DeadlineRef): Promise<void> {
    if (Number.isNaN(Date.parse(ref.dueAt))) {
      throw new RangeError(`MemoryMatchScheduler.upsert: invalid dueAt ${ref.dueAt}`);
    }
    const existing = this.rows.get(keyOf(ref));
    if (existing && existing.version > ref.version) return; // never move a version backwards
    this.rows.set(keyOf(ref), { ...ref });
  }

  async clear(_tx: unknown, key: DeadlineKey): Promise<void> {
    this.rows.delete(keyOf(key));
  }

  async find(key: DeadlineKey): Promise<DeadlineRef | null> {
    const row = this.rows.get(keyOf(key));
    return row ? { ...row } : null;
  }

  async apply(key: DeadlineKey, next: DeadlineRef | null, observedVersion: number): Promise<void> {
    if (next) {
      await this.upsert(null, next);
      return;
    }
    const existing = this.rows.get(keyOf(key));
    if (existing && existing.version <= observedVersion) this.rows.delete(keyOf(key));
  }

  async claimOverdue(options: ClaimOptions): Promise<ClaimedDeadline | null> {
    const cutoff = options.nowMs - options.overdueMs;
    const games = new Set(options.gameIds);
    const candidates = Array.from(this.rows.values())
      .filter((row) => games.has(row.gameId) && Date.parse(row.dueAt) < cutoff)
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
    const row = candidates[0];
    if (!row) return null;
    const leaseUntil = new Date(options.nowMs + options.leaseMs).toISOString();
    this.rows.set(keyOf(row), { ...row, dueAt: leaseUntil });
    return { ref: { ...row }, leaseUntil };
  }

  /** Test helper: every live deadline, oldest first. */
  all(): DeadlineRef[] {
    return Array.from(this.rows.values())
      .map((row) => ({ ...row }))
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  }
}
