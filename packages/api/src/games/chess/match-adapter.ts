/// Chess's adapter for the shared match service (epic 33): the idempotent "something may be due"
/// entry point the relay timer and the deadline cron sweep call, plus the seat check behind relay
/// tokens. Chess keeps its own tables; the adapter routes a deadline to the service.
import type { AdvanceResult } from "@repo/match-core";
import type { MatchGameAdapter, RelayAccess } from "../match/advance-registry";
import { CHESS_GAME_ID } from "./deadlines";
import type { ChessService } from "./service";

/**
 * Builds the adapter the advance endpoint and the deadline sweep call. Advancing is idempotent:
 * a deadline that fires early or twice finds nothing due and only reports the next one.
 */
export function createChessMatchAdapter(service: ChessService): MatchGameAdapter {
  return {
    gameId: CHESS_GAME_ID,
    async advance(key): Promise<AdvanceResult> {
      const { next, subjectKind } = await service.advance(key);
      return { next, subjectKind };
    },
    /** The relay token's identity of the caller: the opaque id of their seat, never their uid. */
    async authorizeRelay(subject, matchId): Promise<RelayAccess | null> {
      return service.seatOf(subject, matchId);
    },
  };
}
