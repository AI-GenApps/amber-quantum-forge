import {
  and,
  type db,
  eq,
  inArray,
  ludoFriendMembers as members,
  or,
  sql,
  ludoFriendTables as tables,
} from "@repo/db";
import type { LudoEnvironment } from "./contracts";
import type { LudoState } from "./store";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Member = typeof members.$inferSelect;
export type Table = typeof tables.$inferSelect & { members: Member[] };
export type Lookup = ({ id: string } | { code: string } | { subject: string }) & { admit?: string };
export async function loadTables(tx: Tx, env: LudoEnvironment, lookup: Lookup, lock: boolean) {
  const scoped = and(eq(members.appId, "ludo"), eq(members.environment, env));
  const where =
    "id" in lookup
      ? eq(tables.id, lookup.id)
      : "code" in lookup
        ? eq(tables.code, lookup.code)
        : inArray(
            tables.id,
            tx
              .select({ id: members.id })
              .from(members)
              .where(and(scoped, eq(members.subject, lookup.subject))),
          );
  if (lock && "id" in lookup)
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`ludo:${env}:${lookup.id}`})::bigint)`,
    );
  const subject = lookup.admit;
  if (subject)
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${"ludo:admit:" + env + ":" + subject})::bigint)`,
    );
  const caps = subject
    ? or(
        eq(tables.owner, subject),
        inArray(
          tables.id,
          tx
            .select({ id: members.id })
            .from(members)
            .where(and(scoped, eq(members.subject, subject), eq(members.status, "pending"))),
        ),
      )
    : undefined;
  const query = tx
    .select()
    .from(tables)
    .where(and(eq(tables.appId, "ludo"), eq(tables.environment, env), or(where, caps)))
    .orderBy(tables.id);
  const rows = await (lock ? query.for("update") : query.for("share"));
  if (!rows.length) return [];
  const roster = await tx
    .select()
    .from(members)
    .where(
      and(
        scoped,
        inArray(
          members.id,
          rows.map((r) => r.id),
        ),
      ),
    )
    .orderBy(members.key);
  return rows.map((t) => ({ ...t, members: roster.filter((m) => m.id === t.id) }));
}

export async function saveTables(tx: Tx, before: Table[], after: Table[]) {
  for (const old of before) {
    if (!after.some((t) => t.id === old.id))
      await tx
        .delete(tables)
        .where(
          and(
            eq(tables.appId, old.appId),
            eq(tables.environment, old.environment),
            eq(tables.id, old.id),
          ),
        );
  }
  for (const { members: roster, ...row } of after) {
    const old = before.find((t) => t.id === row.id);
    if (!old) await tx.insert(tables).values(row);
    else {
      if (old.revision === row.revision) continue;
      await tx
        .update(tables)
        .set(row)
        .where(
          and(
            eq(tables.appId, row.appId),
            eq(tables.environment, row.environment),
            eq(tables.id, row.id),
            eq(tables.revision, old.revision),
          ),
        );
      const removed = old.members.filter((m) => !roster.some((r) => r.subject === m.subject));
      if (removed.length)
        await tx.delete(members).where(
          and(
            eq(members.appId, row.appId),
            eq(members.environment, row.environment),
            eq(members.id, row.id),
            inArray(
              members.subject,
              removed.map((m) => m.subject),
            ),
          ),
        );
    }
    for (const member of roster)
      await tx
        .insert(members)
        .values(member)
        .onConflictDoUpdate({
          target: [members.appId, members.environment, members.id, members.subject],
          set: member,
        });
  }
}

export function endsOfRounds(before: LudoState, after: LudoState) {
  return after.matches.filter(
    (m) =>
      m.friendTableId &&
      (m.status === "finished" || m.status === "abandoned") &&
      before.matches.some((old) => old.matchId === m.matchId && old.status === "active"),
  );
}
export function finishRound(table: Table, state: LudoState) {
  const match = state.matches.find(
    (m) => m.matchId === table.matchId && m.friendTableId === table.id,
  );
  if (!match) return;
  if (match.status === "finished") {
    table.games++;
    const event = state.events.find(
      (e) => e.matchId === match.matchId && e.eventType === "match_finished",
    );
    const winner = (event?.payload as { winner_order?: number[] })?.winner_order?.[0];
    const human = state.players.find(
      (p) => p.matchId === match.matchId && p.seat === winner && !p.isBot,
    );
    const member = table.members.find((m) => m.subject === human?.subject);
    if (member) member.wins++;
  }
  table.matchId = null;
  table.round++;
  table.revision++;
}
export async function syncTables(
  tx: Tx,
  env: LudoEnvironment,
  before: LudoState,
  after: LudoState,
) {
  for (const match of endsOfRounds(before, after)) {
    if (!match.friendTableId) continue;
    const rows = await loadTables(tx, env, { id: match.friendTableId }, true);
    const table = rows[0];
    if (
      !table ||
      table.matchId !== match.matchId ||
      before.friendTables?.some((t) => t.id === table.id)
    )
      continue;
    const old = structuredClone(table);
    finishRound(table, after);
    await saveTables(tx, [old], [table]);
  }
  await saveTables(tx, before.friendTables ?? [], after.friendTables ?? []);
}
