/// `LudoStateScope.seatedIn` for `DrizzleLudoStore` (split out of
/// `drizzle-store.ts` to keep it under the repo's max-lines limit).
import { and, type db, eq, inArray, ludoMatches, ludoPlayers } from "@repo/db";
import type { LudoEnvironment } from "./contracts";
import { LUDO_STORE_APP_ID, type LudoStateScope } from "./store";

type LudoDrizzleTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Ids of the matches in `seatedIn.statuses` where `seatedIn.subject` holds a
 * seat: one indexed lookup (`ludo_players_subject_idx`) joined to the match
 * rows by primary key, so it never scans the environment.
 */
export async function selectSeatedMatchIds(
  transaction: LudoDrizzleTransaction,
  environment: LudoEnvironment,
  seatedIn: NonNullable<LudoStateScope["seatedIn"]>,
): Promise<string[]> {
  if (seatedIn.statuses.length === 0) return [];
  const rows = await transaction
    .select({ matchId: ludoPlayers.matchId })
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
        eq(ludoPlayers.environment, environment),
        eq(ludoPlayers.subject, seatedIn.subject),
        inArray(ludoMatches.status, [...seatedIn.statuses]),
      ),
    );
  return Array.from(new Set(rows.map((row) => row.matchId)));
}
