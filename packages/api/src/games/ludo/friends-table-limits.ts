import { createHash } from "node:crypto";
import { and, type db, eq, mergeRelayRecords as records, sql } from "@repo/db";
import type { LudoEnvironment } from "./contracts";
import { LudoError } from "./errors";
import type { Table } from "./friends-table-store";

export const tableAttemptLimit = 12;
export function limitRecord(subject: string) {
  return createHash("sha256")
    .update("friends-table:" + subject)
    .digest("hex");
}
export function checkTableCap(tables: Table[], subject: string, owner: boolean) {
  if (owner) {
    if (tables.filter((t) => t.owner === subject).length >= 10)
      throw new LudoError(
        429,
        "ludo_invalid_command",
        "You own 10 tables. Delete one before creating another.",
      );
  } else if (
    tables.filter(
      (t) =>
        Date.parse(t.expiresAt) > Date.now() &&
        t.members.some((m) => m.subject === subject && m.status === "pending"),
    ).length >= 5
  ) {
    throw new LudoError(
      429,
      "ludo_invalid_command",
      "You have 5 pending requests. Cancel one before asking to join another table.",
    );
  }
}
export async function takeTableAttempt(
  database: typeof db,
  environment: LudoEnvironment,
  subject: string,
) {
  const key = {
    appId: "ludo",
    environment,
    recordType: "rate_limit",
    recordId: limitRecord(subject),
  };
  const window = sql`now() at time zone 'UTC'`;
  const expired = sql`${records.updatedAt} <= (${window}) - interval '1 minute'`;
  const rows = await database
    .insert(records)
    .values({ ...key, revision: 1, payload: {}, updatedAt: window })
    .onConflictDoUpdate({
      target: [records.appId, records.environment, records.recordType, records.recordId],
      set: {
        updatedAt: sql`case when ${expired} then ${window} else ${records.updatedAt} end`,
        revision: sql`case when ${expired} then 1 else least(${records.revision}+1, ${tableAttemptLimit + 1}) end`,
      },
    })
    .returning({ count: records.revision });
  return (rows[0]?.count ?? Infinity) <= tableAttemptLimit;
}
export function attemptRecordFor(subject: string) {
  return and(
    eq(records.appId, "ludo"),
    eq(records.recordType, "rate_limit"),
    eq(records.recordId, limitRecord(subject)),
  );
}
