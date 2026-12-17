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

/** Drops every `uid` key from a seat object (`{ uid, nickname, rating }` becomes `{ nickname, rating }`). */
function withoutUid(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutUid);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key === "uid" || key.endsWith("Uid")) continue;
    out[key] = withoutUid(inner);
  }
  return out;
}

/**
 * The event as the relay carries it: the realtime event frame with no Firebase uid anywhere. A
 * socket in the room belongs to one of the two players, and neither uid is the other's to learn
 * (bot-policy.md, "Wire and privacy": a bot seat's uid has no player row, so it would also reveal
 * the bot). `actorUid` is nulled and the `started` payload's `white`/`black` keep only
 * `nickname` and `rating`. `clientId` is nulled too: a human move always carries one and a bot move
 * never does, so passing it through would show a socket which opponent is a bot. A client matches
 * its own echo by `payload.color`, `ply` and `uci`, and knows its own colour.
 */
export function relayEventFrame(event: ChessMatchEvent) {
  const frame = eventToFrame(event, false);
  return {
    ...frame,
    actorUid: null,
    clientId: null,
    payload: withoutUid(frame.payload) as typeof frame.payload,
  };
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
