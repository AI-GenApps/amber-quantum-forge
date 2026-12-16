/// A small per-instance backoff for the sweep a ticket poll starts. A free ticket past its
/// bot-fill moment makes every poll start `sweepMatchmakingNow`; when that sweep runs but does
/// not seat the ticket (the match could not be formed, or the ticket fell outside the sweep's
/// ticket limit), the next poll from every waiting client would repeat the same failing work. So
/// a sweep that leaves the ticket searching delays the next poll-triggered sweep for that ticket
/// by the same interval the deadline adapter uses to retry (`TICKET_RETRY_MS`). A sweep that
/// seats the ticket needs no backoff: the ticket is no longer searching.

/** Matches the match adapter's retry delay for a ticket that is due but still searching. */
export const POLL_SWEEP_BACKOFF_MS = 5_000;

const MAX_TRACKED_TICKETS = 1_000;

export class PollSweepBackoff {
  private readonly retryAtMs = new Map<string, number>();

  /** Whether a poll of `ticketId` may start a sweep now. */
  allows(ticketId: string, nowMs: number = Date.now()): boolean {
    const retryAt = this.retryAtMs.get(ticketId);
    if (retryAt === undefined) return true;
    if (retryAt <= nowMs) {
      this.retryAtMs.delete(ticketId);
      return true;
    }
    return false;
  }

  /** Records that a sweep ran and left `ticketId` searching. */
  recordUnseated(ticketId: string, nowMs: number = Date.now()): void {
    if (this.retryAtMs.size >= MAX_TRACKED_TICKETS) this.prune(nowMs);
    this.retryAtMs.set(ticketId, nowMs + POLL_SWEEP_BACKOFF_MS);
  }

  private prune(nowMs: number): void {
    for (const [ticketId, retryAt] of Array.from(this.retryAtMs)) {
      if (retryAt <= nowMs) this.retryAtMs.delete(ticketId);
    }
    // Still full (every entry live): drop the oldest insertion so the map stays bounded.
    if (this.retryAtMs.size >= MAX_TRACKED_TICKETS) {
      const oldest = this.retryAtMs.keys().next();
      if (!oldest.done) this.retryAtMs.delete(oldest.value);
    }
  }
}
