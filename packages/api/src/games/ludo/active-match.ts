/**
 * `GET /:environment/active-match`: the resume lookup. A client that was
 * killed or lost its connection mid-match calls this on launch to learn
 * whether the subject still holds a seat in an `active` match, so the lobby
 * can offer a way back in instead of letting the seat time out unseen.
 *
 * The lookup applies the same lazy path as `getMatchState` (bot turns,
 * timeout/forfeit, coin-stake settlement), so a match that has already
 * timed out is resolved first and is never offered for resume.
 */
import type { LudoEnvironment, LudoMatchState as WireMatchState } from "./contracts";
import { getMatchState } from "./service";
import type { LudoServiceDependencies } from "./service-types";
import type { LudoStore } from "./store";

/** Upper bound on candidate matches resolved per lookup. */
const MAX_CANDIDATES = 5;

/**
 * Returns the public state of the subject's most recently updated `active`
 * match (after lazily resolving timeouts), or `null` when there is none.
 * Finished, waiting and other subjects' matches are ignored.
 */
export async function findActiveMatchForSubject(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  dependencies: LudoServiceDependencies = {},
): Promise<WireMatchState | null> {
  const candidateIds = await store.read(environment, async (state) => {
    const seated = new Set(
      state.players
        .filter((player) => player.subject === subject && !player.isBot)
        .map((player) => player.matchId),
    );
    return state.matches
      .filter((match) => match.status === "active" && seated.has(match.matchId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, MAX_CANDIDATES)
      .map((match) => match.matchId);
  });

  for (const matchId of candidateIds) {
    const { matchState } = await getMatchState(store, environment, subject, matchId, dependencies);
    if (matchState.status === "active") return matchState;
  }
  return null;
}
