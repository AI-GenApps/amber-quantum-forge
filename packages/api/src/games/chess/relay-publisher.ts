/// Relay fan-out for chess (epic 33, milestone 5). After the realtime hub (the Vercel WebSocket and
/// Redis path) the same committed events go to the relay as one frame per publish, in room
/// `chess:<matchId>`. The two run side by side until the web client moves over; a failure of one
/// never stops the other.
import type { MatchTransport } from "@repo/match-core";
import { NullTransport, sharedMatchTransport } from "../match/transport";
import type { ChessMatchEvent } from "./contracts";
import { CHESS_GAME_ID } from "./deadlines";
import { chessRealtimePublisher } from "./publish";
import type { ChessEventPublisher } from "./publisher";
import { eventToFrame } from "./realtime/protocol";

/**
 * The event as the relay carries it: the realtime event frame, without `actorUid`. A socket in the
 * room belongs to one of the two players, and the other player's Firebase uid is not theirs to
 * learn. The client has the actor from `payload` (`color`, `by`) and its own `clientId`.
 */
export function relayEventFrame(event: ChessMatchEvent) {
  return { ...eventToFrame(event, false), actorUid: null };
}

export class ChessRelayPublisher implements ChessEventPublisher {
  constructor(private readonly transport: MatchTransport) {}

  async publish(matchId: string, events: readonly ChessMatchEvent[]): Promise<void> {
    if (events.length === 0) return;
    await this.transport.publish({
      gameId: CHESS_GAME_ID,
      matchId,
      payload: { events: events.map(relayEventFrame) },
    });
  }
}

/**
 * Publishes to every member, each isolated from the others' failures. When any failed, the first
 * error is rethrown once all have finished, so the service logs it as it did before.
 */
export class FanoutChessPublisher implements ChessEventPublisher {
  constructor(private readonly members: readonly ChessEventPublisher[]) {}

  async publish(matchId: string, events: readonly ChessMatchEvent[]): Promise<void> {
    const results = await Promise.allSettled(
      this.members.map(async (member) => member.publish(matchId, events)),
    );
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
    }
  }
}

/**
 * What the configured service publishes through: the realtime hub, plus the relay when
 * `MATCH_RELAY_URL` is set. Resolved on each publish (the transport itself is memoized), so
 * importing this module reads no environment.
 */
export function chessEventPublisherFor(
  relay: MatchTransport,
  realtime: ChessEventPublisher = chessRealtimePublisher,
): ChessEventPublisher {
  if (relay instanceof NullTransport) return realtime;
  return new FanoutChessPublisher([realtime, new ChessRelayPublisher(relay)]);
}

export const chessEventPublisher: ChessEventPublisher = {
  publish: (matchId, events) =>
    chessEventPublisherFor(sharedMatchTransport()).publish(matchId, events),
};
