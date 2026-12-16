import type { db } from "@repo/db";

/// Database handle types shared by the match service adapters. The core ports are generic over
/// the transaction type; in the API it is the Drizzle transaction.

type Database = typeof db;
export type MatchTx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** What a store method needs: the pool or an open transaction (both can run queries and nest). */
export type MatchExecutor = Pick<
  MatchTx,
  "insert" | "select" | "update" | "delete" | "execute" | "transaction"
>;

export function parseInstant(iso: string, label: string): Date {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`${label}: invalid ISO timestamp ${JSON.stringify(iso)}`);
  }
  return date;
}
