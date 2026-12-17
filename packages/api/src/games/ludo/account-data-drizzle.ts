/// `LudoAccountData` over PostgreSQL. One transaction covers every table and
/// environment, so a failed deletion leaves the player untouched.
import {
  and,
  db,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  ludoAdRewardClaims,
  ludoBalances,
  ludoDailyRewardState,
  ludoFreePlayWinClaims,
  ludoInventory,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoProgression,
  ludoRevenueCatEvents,
  ludoRooms,
  ludoSubscriptions,
  ludoWalletTransactions,
  ludoXpClaims,
  ne,
  sql,
} from "@repo/db";
import {
  isLiveLudoMatchStatus,
  LUDO_ENVIRONMENTS,
  LUDO_SUBSCRIPTION_SYNC_EVENT_TYPE,
  type LudoAccountData,
  type LudoAccountMatch,
} from "./account-data";
import type { LudoEnvironment } from "./contracts";
import { lockSubjectWallet } from "./economy-drizzle-store-purchase";
import { LUDO_STORE_APP_ID } from "./store";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

export type LudoAccountDatabase = Pick<typeof db, "select" | "transaction">;

/** Tables whose rows belong to the player alone. */
const OWNED_TABLES = [
  ludoWalletTransactions,
  ludoBalances,
  ludoInventory,
  ludoProgression,
  ludoDailyRewardState,
  ludoAdRewardClaims,
  ludoFreePlayWinClaims,
  ludoXpClaims,
  ludoSubscriptions,
] as const;

const environments = [...LUDO_ENVIRONMENTS];

export class DrizzleLudoAccountData implements LudoAccountData {
  constructor(private readonly database: LudoAccountDatabase = db) {}

  async matchesOf(subject: string): Promise<LudoAccountMatch[]> {
    const rows = await this.database
      .select({
        environment: ludoPlayers.environment,
        matchId: ludoPlayers.matchId,
        status: ludoMatches.status,
      })
      .from(ludoPlayers)
      .innerJoin(
        ludoMatches,
        and(
          eq(ludoMatches.appId, ludoPlayers.appId),
          eq(ludoMatches.environment, ludoPlayers.environment),
          eq(ludoMatches.matchId, ludoPlayers.matchId),
        ),
      )
      .where(
        and(
          eq(ludoPlayers.appId, LUDO_STORE_APP_ID),
          inArray(ludoPlayers.environment, environments),
          eq(ludoPlayers.subject, subject),
        ),
      );
    return rows.map((row) => ({
      environment: row.environment as LudoEnvironment,
      matchId: row.matchId,
      live: isLiveLudoMatchStatus(row.status),
    }));
  }

  async erase(subject: string, tombstone: string): Promise<void> {
    await this.database.transaction(async (tx) => {
      // The lock every wallet write takes, so none interleaves with this.
      for (const environment of environments) {
        await lockSubjectWallet(tx, environment, subject);
      }

      const seatedInMatch = exists(
        tx
          .select({ seat: ludoPlayers.seat })
          .from(ludoPlayers)
          .where(
            and(
              eq(ludoPlayers.appId, ludoMatches.appId),
              eq(ludoPlayers.environment, ludoMatches.environment),
              eq(ludoPlayers.matchId, ludoMatches.matchId),
              eq(ludoPlayers.subject, subject),
            ),
          ),
      );
      // First: bumping the revision locks each live match row and makes a
      // turn that is being processed right now fail its revision check, so
      // it cannot write the old uid back over the seat.
      const live = await tx
        .update(ludoMatches)
        .set({ revision: sql`${ludoMatches.revision} + 1` })
        .where(
          and(
            eq(ludoMatches.appId, LUDO_STORE_APP_ID),
            inArray(ludoMatches.environment, environments),
            inArray(ludoMatches.status, ["waiting", "active"]),
            seatedInMatch,
          ),
        )
        .returning({ environment: ludoMatches.environment, matchId: ludoMatches.matchId });
      for (const match of live) {
        await tx
          .update(ludoPlayers)
          .set({
            missCount: sql`greatest(${ludoPlayers.missCount}, ${LUDO_FORFEIT_MISS_THRESHOLD - 1})`,
          })
          .where(
            and(
              eq(ludoPlayers.appId, LUDO_STORE_APP_ID),
              eq(ludoPlayers.environment, match.environment),
              eq(ludoPlayers.matchId, match.matchId),
              eq(ludoPlayers.subject, subject),
            ),
          );
      }
      await tx
        .update(ludoPlayers)
        // A private-room seat's persona is the player's own profile name: erased with the uid
        // (a seat without a stored persona reads back as the generated one for its match and seat).
        .set({ subject: tombstone, displayNameCache: null, persona: null })
        .where(
          and(
            eq(ludoPlayers.appId, LUDO_STORE_APP_ID),
            inArray(ludoPlayers.environment, environments),
            eq(ludoPlayers.subject, subject),
          ),
        );

      const ownTickets = and(
        eq(ludoMatchmakingTickets.appId, LUDO_STORE_APP_ID),
        inArray(ludoMatchmakingTickets.environment, environments),
        eq(ludoMatchmakingTickets.subject, subject),
      );
      await tx
        .delete(ludoMatchmakingTickets)
        .where(and(ownTickets, ne(ludoMatchmakingTickets.status, "matched")));
      await tx.update(ludoMatchmakingTickets).set({ subject: tombstone }).where(ownTickets);

      const ownRooms = and(
        eq(ludoRooms.appId, LUDO_STORE_APP_ID),
        inArray(ludoRooms.environment, environments),
        eq(ludoRooms.ownerSubject, subject),
      );
      await tx.delete(ludoRooms).where(and(ownRooms, isNull(ludoRooms.matchId)));
      await tx
        .update(ludoRooms)
        .set({ ownerSubject: tombstone, ownerProfileName: null })
        .where(and(ownRooms, isNotNull(ludoRooms.matchId)));

      // Kept (anonymised) purchase events stop a purchase being granted twice.
      const ownEvents = and(
        eq(ludoRevenueCatEvents.appId, LUDO_STORE_APP_ID),
        inArray(ludoRevenueCatEvents.environment, environments),
        eq(ludoRevenueCatEvents.subject, subject),
      );
      await tx
        .delete(ludoRevenueCatEvents)
        .where(
          and(ownEvents, eq(ludoRevenueCatEvents.eventType, LUDO_SUBSCRIPTION_SYNC_EVENT_TYPE)),
        );
      await tx.update(ludoRevenueCatEvents).set({ subject: tombstone }).where(ownEvents);

      for (const table of OWNED_TABLES) {
        await tx
          .delete(table)
          .where(
            and(
              eq(table.appId, LUDO_STORE_APP_ID),
              inArray(table.environment, environments),
              eq(table.subject, subject),
            ),
          );
      }
    });
  }
}
