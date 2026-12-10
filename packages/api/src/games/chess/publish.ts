import type { ChessMatchEvent } from "./contracts";
import type { ChessEventPublisher } from "./publisher";
import type { ChessRealtimeHub } from "./realtime/hub";

/**
 * M3's publish hook, backed by the realtime hub. `ChessService` calls
 * `publish` after the transaction that appended `events` committed. Events go
 * to this instance's sockets first (no network hop) and then to the other
 * instances through the bus (Redis Streams). A bus failure is thrown to the
 * service, which logs and swallows it: Postgres stays the source of truth and
 * clients replay from it.
 */
export class ChessRealtimePublisher implements ChessEventPublisher {
  constructor(private readonly hub: Pick<ChessRealtimeHub, "deliverLocal" | "bus">) {}

  async publish(matchId: string, events: readonly ChessMatchEvent[]): Promise<void> {
    if (events.length === 0) return;
    this.hub.deliverLocal(matchId, events);
    await this.hub.bus.publish(matchId, { kind: "events", events: [...events] });
  }
}

/**
 * Install target for `routes.ts`: resolves the process-wide realtime lazily so
 * importing this module costs nothing (and creates no import cycle with
 * `routes.ts`, which the realtime module imports).
 */
export const chessRealtimePublisher: ChessEventPublisher = {
  async publish(matchId, events) {
    const { getChessRealtime } = await import("./realtime");
    await getChessRealtime().publisher.publish(matchId, events);
  },
};

/** Installs the realtime publisher into the configured service (idempotent). */
export async function installChessRealtimePublisher(): Promise<void> {
  const { getChessRealtime } = await import("./realtime");
  getChessRealtime();
}
