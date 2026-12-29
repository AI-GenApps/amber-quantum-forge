/// Read paths for a seated player (split out of `service.ts` to keep it under
/// the repo's max-lines limit): `getMatchState` applies lazy bot turns and
/// timeouts before returning, and `getMatchView` is the HTTP polling view.
import { settleCoinStakeMatchOnce } from "./coin-stake";
import type {
  LudoEnvironment,
  LudoEvent,
  LudoMatchView,
  LudoMatchState as WireMatchState,
} from "./contracts";
import { LudoForbiddenSeatError, LudoMatchNotFoundError } from "./errors";
import { publicStateFor, publishMatchView, recentEventsFrom } from "./match-view";
import { canReclaim } from "./reclaim";
import type { LudoServiceDependencies } from "./service-types";
import {
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  type LudoStore,
  ludoMatchScope,
  retryOnMatchConflict,
} from "./store";
import { applyLazyUpdates, lazyUpdateMayBeDue } from "./sweep";

interface SeatedMatchRead {
  matchState: WireMatchState;
  recentEvents: LudoEvent[];
  reclaimableSeat?: number;
  botTurns: number;
  paused?: boolean;
  timedOut: boolean;
}

function stateForOwner(
  state: LudoState,
  row: LudoMatchRow,
  players: LudoPlayerRow[],
  subject: string,
): Pick<SeatedMatchRead, "matchState" | "reclaimableSeat"> {
  const view = publicStateFor(state, row);
  const owner = players.find((p) => p.subject === subject);
  return {
    matchState: view,
    reclaimableSeat:
      owner && canReclaim(state, row, owner, view.winnerOrder) ? owner.seat : undefined,
  };
}

/** The match row and roster, after checking `subject` holds a seat. */
function seatedMatch(
  state: LudoState,
  matchId: string,
  subject: string,
): { row: LudoMatchRow; playerRows: LudoPlayerRow[] } {
  const row = state.matches.find((m) => m.matchId === matchId);
  if (!row) throw new LudoMatchNotFoundError(matchId);
  const playerRows = state.players.filter((p) => p.matchId === matchId);
  if (!playerRows.some((p) => p.subject === subject)) throw new LudoForbiddenSeatError();
  return { row, playerRows };
}

/**
 * One poll of a seated player's match. The common case (no bot step or
 * timeout due) is a single read-only, match-scoped snapshot that also
 * yields the recent-event window, so a poll never opens a write
 * transaction nor competes for the match row with a command. Only when a
 * lazy update may be due does it fall back to the transactional path.
 */
async function readSeatedMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  dependencies: LudoServiceDependencies,
): Promise<SeatedMatchRead> {
  const snapshot = await store.read(
    environment,
    async (state): Promise<SeatedMatchRead | null> => {
      const { row, playerRows } = seatedMatch(state, matchId, subject);
      if (lazyUpdateMayBeDue(state, row, playerRows, new Date().toISOString())) return null;
      return {
        ...stateForOwner(state, row, playerRows, subject),
        recentEvents: recentEventsFrom(state, matchId),
        botTurns: 0,
        timedOut: false,
      };
    },
    ludoMatchScope(matchId),
  );
  if (snapshot) return snapshot;

  // Two concurrent reads can both try to apply the same bot turn/timeout;
  // the loser hits the store's revision guard. Re-reading then observes the
  // winner's result, so retry a bounded number of times instead of failing a
  // plain GET.
  return retryOnMatchConflict(() =>
    store.transact(
      environment,
      async (state) => {
        const { row, playerRows } = seatedMatch(state, matchId, subject);
        const now = new Date().toISOString();
        const lazy = applyLazyUpdates(state, row, playerRows, now, dependencies.diceSource);
        return {
          ...stateForOwner(state, row, playerRows, subject),
          recentEvents: recentEventsFrom(state, matchId),
          botTurns: lazy.botTurns,
          timedOut: lazy.timedOut,
          paused: lazy.paused,
        };
      },
      ludoMatchScope(matchId),
    ),
  );
}

/** `getMatchState` plus the recent-event window read in the same snapshot. */
async function getSeatedMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  dependencies: LudoServiceDependencies,
): Promise<SeatedMatchRead> {
  const result = await readSeatedMatch(store, environment, subject, matchId, dependencies);
  // Bot turns and timeouts/forfeits applied by a read are real state changes
  // nobody else has published yet, so fan them out like a command's result;
  // otherwise a Firestore-listening client keeps rendering a board whose
  // match the server already finished.
  if (result.paused || result.botTurns > 0 || result.timedOut) {
    await publishMatchView(
      store,
      environment,
      result.matchState,
      dependencies,
      result.recentEvents,
    );
  }
  // A poll can be the first thing to observe a lazily-applied timeout, so
  // it must also be able to trigger a coin-stake match's refund/payout —
  // see `settleCoinStakeMatch`'s escrow-status idempotency guard, which
  // makes this safe to call from every observer of a status change.
  await settleCoinStakeMatchOnce(store, environment, result.matchState, dependencies);
  if (result.reclaimableSeat !== undefined) {
    result.matchState = { ...result.matchState, reclaimableSeat: result.reclaimableSeat };
  }
  return result;
}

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
  const { matchState } = await getSeatedMatch(store, environment, subject, matchId, dependencies);
  return { matchState };
}

/**
 * `GET /:environment/matches/:matchId/state` (task 22): the HTTP polling
 * fallback for clients without Firestore connectivity. Builds the exact
 * same `LudoMatchView` shape a `MatchViewPublisher.publish()` call would
 * have carried, synchronously from `LudoStore` — this route (not the
 * Firestore mirror) is the ground truth. Enforces seat ownership exactly
 * like `getMatchState` (`LudoForbiddenSeatError` for a caller not seated in
 * the match), and takes the event window from the same snapshot as the
 * match state, so the two can never disagree.
 */
export async function getMatchView(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  dependencies: LudoServiceDependencies = {},
): Promise<{ matchView: LudoMatchView }> {
  const { matchState, recentEvents } = await getSeatedMatch(
    store,
    environment,
    subject,
    matchId,
    dependencies,
  );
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
