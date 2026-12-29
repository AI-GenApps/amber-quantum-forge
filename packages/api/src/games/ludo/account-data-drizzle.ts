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
  ludoFriendTables,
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
  mergeRelayRecords,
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
import { attemptRecordFor } from "./friends-table-limits";
import { loadTables, saveTables } from "./friends-table-store";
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
    const owned = await this.database
      .select()
      .from(ludoFriendTables)
      .where(
        and(
          eq(ludoFriendTables.appId, LUDO_STORE_APP_ID),
          eq(ludoFriendTables.owner, subject),
          inArray(ludoFriendTables.environment, environments),
        ),
      );
    for (const t of owned)
      if (
        t.matchId &&
        !rows.some((r) => r.environment === t.environment && r.matchId === t.matchId)
      )
        rows.push({ environment: t.environment, matchId: t.matchId, status: "active" });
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

      await tx.delete(mergeRelayRecords).where(attemptRecordFor(subject));
      for (const env of LUDO_ENVIRONMENTS) {
        const rows = await loadTables(tx, env, { subject }, true);
        for (const t of rows)
          if (t.owner === subject && t.matchId)
            await tx
              .update(ludoMatches)
              .set({
                status: "abandoned",
                friendPause: null,
                turnDeadlineAt: null,
                updatedAt: new Date(),
                revision: sql`${ludoMatches.revision}+1`,
              })
              .where(
                and(
                  eq(ludoMatches.appId, LUDO_STORE_APP_ID),
                  eq(ludoMatches.environment, env),
                  eq(ludoMatches.matchId, t.matchId),
                  eq(ludoMatches.friendTableId, t.id),
                ),
              );
        const kept = structuredClone(rows).filter((t) => t.owner !== subject);
        for (const t of kept) {
          if (
            t.matchId &&
            t.members.some(
              (m) => m.subject === subject && m.readyRound === t.round && m.status === "approved",
            )
          ) {
            t.round++;
            t.matchId = null;
          }
          t.members = t.members.filter((m) => m.subject !== subject);
          t.revision++;
        }
        await saveTables(tx, rows, kept);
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
        .set({
          revision: sql`${ludoMatches.revision} + 1`,
          status: sql`case when friend_table_id is null then status else 'abandoned' end`,
          friendPause: null,
          updatedAt: sql`case when friend_table_id is null then updated_at else now() end`,
          turnDeadlineAt: sql`case when friend_table_id is null then turn_deadline_at else null end`,
        })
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
