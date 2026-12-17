/// `DELETE /api/games/ludo/account`: in-app account deletion. Authenticated by
/// the API access token; covers every environment of the Ludo data.
import type { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { removeChessIdentity } from "../chess/account";
import type { LudoAccountMatch } from "./account-data";
import { InMemoryLudoAccountData } from "./account-data-memory";
import {
  type LudoMatchAccessEraser,
  noMatchAccessEraser,
  noMatchViewEraser,
} from "./account-match-views";
import { newDeletedLudoSubject } from "./deleted-subject";
import { InMemoryLudoEconomyStore, type LudoEconomyStore } from "./economy-store";
import { LudoError } from "./errors";
import { publicStateFor, publishMatchView } from "./match-view";
import type { MatchViewPublisher } from "./match-view-publisher";
import type { LudoRouteDependencies } from "./routes-types";
import { type LudoStore, ludoMatchScope } from "./store";

/** Finished matches' mirrors are removed this many at a time. */
const MATCH_VIEW_BATCH = 20;

export function registerLudoAccountRoutes(
  routes: Hono,
  dependencies: LudoRouteDependencies,
  economyStore: LudoEconomyStore,
  matchViewPublisher: MatchViewPublisher,
): void {
  const accountData =
    dependencies.accountData ??
    (economyStore instanceof InMemoryLudoEconomyStore
      ? new InMemoryLudoAccountData(dependencies.store, economyStore)
      : null);
  // The same Firebase project serves every W3 Dev game, so the rule for what
  // happens to the sign-in is the chess one: an Apple or Google login and its
  // platform account are kept, a guest login and its account are deleted.
  const removeIdentity = dependencies.removeIdentity ?? removeChessIdentity;
  const eraseMatchView = dependencies.eraseMatchView ?? noMatchViewEraser;
  const eraseMatchAccess = dependencies.eraseMatchAccess ?? noMatchAccessEraser;

  routes.delete("/account", async (c) => {
    const verification = await verifyApiToken(c.req.header("Authorization"));
    if (!verification.ok) {
      const error = new LudoError(
        401,
        "ludo_authentication_required",
        "A valid API access token is required",
      );
      return c.json(error.response(), error.status);
    }
    const subject = verification.payload.sub;
    try {
      if (!accountData) throw new Error("ludo account deletion: no data eraser configured");
      const matches = await accountData.matchesOf(subject);
      // Before the data: a failure here can be retried, while after it the
      // finished matches could no longer be found by uid.
      await eraseViews(eraseMatchView, matches);
      await eraseLiveAccess(eraseMatchAccess, subject, matches);
      await accountData.erase(subject, newDeletedLudoSubject());
      await republishLiveViews(dependencies.store, matchViewPublisher, matches);
      await removeIdentity(subject);
    } catch (cause) {
      console.error(
        "ludo account deletion failed",
        cause instanceof Error ? cause.message : String(cause),
      );
      const error = new LudoError(
        503,
        "ludo_account_deletion_incomplete",
        "Your account could not be fully deleted. Please try again.",
      );
      return c.json(error.response(), error.status);
    }
    return c.json({ deleted: true });
  });
}

async function eraseViews(
  eraseMatchView: NonNullable<LudoRouteDependencies["eraseMatchView"]>,
  matches: readonly LudoAccountMatch[],
): Promise<void> {
  const finished = matches.filter((match) => !match.live);
  for (let start = 0; start < finished.length; start += MATCH_VIEW_BATCH) {
    await Promise.all(
      finished
        .slice(start, start + MATCH_VIEW_BATCH)
        .map((match) => eraseMatchView(match.environment, match.matchId)),
    );
  }
}

/**
 * Removes the leaving player's `access/{uid}` document from every match still being played (the
 * finished ones were removed with their whole mirror above). The uid is in that document's path,
 * so it must not outlive the account. Best-effort and logged, unlike the finished-match erase: the
 * cleanup of terminal matches (`firestore-match-view-cleanup.ts`) deletes every access document of
 * the match once it ends, so a miss here is bounded by the match's remaining life, and the account
 * deletion itself must not be blocked by it. A retry of the deletion also re-runs this while the
 * matches are still found by uid.
 */
async function eraseLiveAccess(
  eraseMatchAccess: LudoMatchAccessEraser,
  subject: string,
  matches: readonly LudoAccountMatch[],
): Promise<void> {
  for (const { environment, matchId, live } of matches) {
    if (!live) continue;
    try {
      await eraseMatchAccess(environment, matchId, subject);
    } catch (cause) {
      console.error(
        JSON.stringify({
          event: "ludo_account_access_erase_failed",
          environment,
          matchId,
          message: (cause instanceof Error ? cause.message : String(cause)).slice(0, 500),
        }),
      );
    }
  }
}

/** Overwrites the mirrors of matches still being played, so the other players'
 * copies stop carrying the uid at once. Best-effort, like every publish: the
 * next turn publishes again. */
async function republishLiveViews(
  store: LudoStore,
  matchViewPublisher: MatchViewPublisher,
  matches: readonly LudoAccountMatch[],
): Promise<void> {
  for (const { environment, matchId, live } of matches) {
    if (!live) continue;
    try {
      const matchState = await store.read(
        environment,
        async (state) => {
          const row = state.matches.find((match) => match.matchId === matchId);
          return row ? publicStateFor(state, row) : null;
        },
        ludoMatchScope(matchId),
      );
      if (matchState) {
        await publishMatchView(store, environment, matchState, { matchViewPublisher });
      }
    } catch (cause) {
      console.error(
        "ludo account deletion: match view refresh failed",
        cause instanceof Error ? cause.message : String(cause),
      );
    }
  }
}
