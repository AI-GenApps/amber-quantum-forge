/// Read paths for a seated player (split out of `service.ts` to keep it under
/// the repo's max-lines limit): `getMatchState` applies lazy bot turns and
/// timeouts before returning, and `getMatchView` is the HTTP polling view.
import { settleCoinStakeMatch } from "./coin-stake";
import type { LudoEnvironment, LudoMatchView, LudoMatchState as WireMatchState } from "./contracts";
import { LudoForbiddenSeatError, LudoMatchNotFoundError } from "./errors";
import { loadRecentEvents, publicStateFor, publishMatchView } from "./match-view";
import type { LudoServiceDependencies } from "./service-types";
import { LudoStorageError, type LudoStore, ludoMatchScope } from "./store";
import { applyLazyUpdates } from "./sweep";

/**
 * Reads the current match state for a seated player (`GET
 * /:environment/matches/:matchId`), applying the lazy timeout check first
 * so a client polling a stalled opponent's match always observes the
 * post-timeout state, without needing to send `claim_timeout` itself.
 */
export async function getMatchState(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  dependencies: LudoServiceDependencies = {},
): Promise<{ matchState: WireMatchState }> {
  // Two concurrent reads can both try to apply the same bot turn/timeout;
  // the loser hits the store's revision guard. Re-reading then observes the
  // winner's result, so retry a bounded number of times instead of failing a
  // plain GET.
  let result: { matchState: WireMatchState; botTurns: number; timedOut: boolean } | undefined;
  for (let attempt = 0; result === undefined; attempt += 1) {
    try {
      result = await store.transact(
        environment,
        async (state) => {
          const row = state.matches.find((m) => m.matchId === matchId);
          if (!row) throw new LudoMatchNotFoundError(matchId);
          const playerRows = state.players.filter((p) => p.matchId === matchId);
          const seat = playerRows.find((p) => p.subject === subject)?.seat;
          if (seat === undefined) throw new LudoForbiddenSeatError();

          const now = new Date().toISOString();
          const lazy = applyLazyUpdates(state, row, playerRows, now, dependencies.diceSource);

          return {
            matchState: publicStateFor(state, row),
            botTurns: lazy.botTurns,
            timedOut: lazy.timedOut,
          };
        },
        ludoMatchScope(matchId),
      );
    } catch (cause) {
      const conflict = cause instanceof LudoStorageError && cause.code === "ludo_match_conflict";
      if (!conflict || attempt >= 2) throw cause;
    }
  }
  // Bot turns and timeouts/forfeits applied by a read are real state changes
  // nobody else has published yet, so fan them out like a command's result;
  // otherwise a Firestore-listening client keeps rendering a board whose
  // match the server already finished.
  if (result.botTurns > 0 || result.timedOut) {
    await publishMatchView(store, environment, result.matchState, dependencies);
  }
  // A poll can be the first thing to observe a lazily-applied timeout, so
  // it must also be able to trigger a coin-stake match's refund/payout —
  // see `settleCoinStakeMatch`'s escrow-status idempotency guard, which
  // makes this safe to call from every observer of a status change.
  await settleCoinStakeMatch(store, environment, result.matchState, dependencies);
  return { matchState: result.matchState };
}

/**
 * `GET /:environment/matches/:matchId/state` (task 22): the HTTP polling
 * fallback for clients without Firestore connectivity. Builds the exact
 * same `LudoMatchView` shape a `MatchViewPublisher.publish()` call would
 * have carried, synchronously from `LudoStore` — this route (not the
 * Firestore mirror) is the ground truth. Enforces seat ownership by
 * delegating to `getMatchState`, which throws `LudoForbiddenSeatError` for
 * a caller not seated in the match.
 */
export async function getMatchView(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  dependencies: LudoServiceDependencies = {},
): Promise<{ matchView: LudoMatchView }> {
  const { matchState } = await getMatchState(store, environment, subject, matchId, dependencies);
  const recentEvents = await loadRecentEvents(store, environment, matchId);
  return {
    matchView: {
      matchId,
      environment,
      matchState,
      recentEvents,
      publishedAt: new Date().toISOString(),
    },
  };
}
