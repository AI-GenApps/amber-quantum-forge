import type { ChessMatchEvent } from "./contracts";

/**
 * Fan-out hook. The service calls `publish` after the transaction that
 * appended `events` has committed, in `seq` order. Implementations (M4:
 * WebSocket + Redis streams) must never throw into the request path; the
 * service additionally swallows and logs any failure, because Postgres stays
 * the source of truth and clients replay from `GET /matches/:id/events`.
 */
export interface ChessEventPublisher {
  publish(matchId: string, events: readonly ChessMatchEvent[]): void | Promise<void>;
}

export class NullChessEventPublisher implements ChessEventPublisher {
  publish(): void {}
}
