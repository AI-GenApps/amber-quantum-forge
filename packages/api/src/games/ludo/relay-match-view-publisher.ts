/// Relay fan-out for Ludo (epic 33, milestone 5): after the Firestore mirror, the same view goes to
/// the realtime relay as a frame in room `ludo:<matchId>`. The payload is exactly the document the
/// Firestore mirror writes (`matchViewToWire(view, null)`): no viewer, no co-player uid, no bot
/// marker, so every socket in the room can be sent the same frame.
import type { MatchTransport } from "@repo/match-core";
import type { LudoEnvironment, LudoMatchView } from "./contracts";
import { LUDO_GAME_ID } from "./deadlines";
import type { MatchViewPublisher } from "./match-view-publisher";
import { matchViewToWire } from "./wire";

export class RelayMatchViewPublisher implements MatchViewPublisher {
  constructor(private readonly transport: MatchTransport) {}

  async publish(
    _appId: string,
    _environment: LudoEnvironment,
    matchId: string,
    view: LudoMatchView,
  ): Promise<void> {
    await this.transport.publish({
      gameId: LUDO_GAME_ID,
      matchId,
      payload: matchViewToWire(view, null),
    });
  }
}

/**
 * Publishes to every member, each isolated from the others' failures: a Firestore outage must not
 * stop the relay frame, and the other way round. When any member failed, the first error is rethrown
 * after all have finished, so a caller sees the same failure it saw before the relay existed.
 */
export class FanoutMatchViewPublisher implements MatchViewPublisher {
  constructor(private readonly members: readonly MatchViewPublisher[]) {}

  async publish(
    appId: string,
    environment: LudoEnvironment,
    matchId: string,
    view: LudoMatchView,
  ): Promise<void> {
    const results = await Promise.allSettled(
      this.members.map((member) => member.publish(appId, environment, matchId, view)),
    );
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
    }
  }
}
