import { randomInt, randomUUID } from "node:crypto";
import type { LudoEnvironment, LudoMatchState } from "./contracts";
import { LUDO_RULESETS_BY_ID } from "./engine";
import { LudoError } from "./errors";
import { checkTableCap } from "./friends-table-limits";
import type { Lookup, Member, Table } from "./friends-table-store";
import { publicStateFor, publishMatchView } from "./match-view";
import { sanitizeProfileName } from "./seat-identity";
import { humanSeat } from "./seating";
import type { LudoServiceDependencies } from "./service-types";
import type { LudoMatchRow, LudoState, LudoStore } from "./store";

export type TableInput = {
  action: string;
  id?: string;
  code?: string;
  key?: string;
  revision?: number;
  round?: number;
  name?: string;
  matchId?: string | null;
};
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function invite() {
  return {
    code: Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join(""),
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
  };
}
function missing(): never {
  throw new LudoError(404, "ludo_room_not_found", "Table or request no longer available.");
}
function conflict(message = "Table changed. Try again."): never {
  throw new LudoError(409, "ludo_match_not_joinable", message);
}
function approved(t: Table) {
  return t.members
    .filter((m) => m.status === "approved")
    .sort(
      (a, b) =>
        Number(b.subject === t.owner) - Number(a.subject === t.owner) || a.key.localeCompare(b.key),
    );
}
function view(t: Table, subject: string) {
  const me = t.members.find((m) => m.subject === subject);
  if (!me) return missing();
  const inviteMs = Date.parse(t.expiresAt) - Date.now();
  const valid = inviteMs > 0;
  if (me.status === "pending") {
    if (!valid) return missing();
    return { id: t.id, pending: true, key: me.key, suffix: t.code.slice(-4) };
  }
  const owner = subject === t.owner;
  const members = approved(t).map((m) => ({
    ...(owner ? { key: m.key } : {}),
    name: m.name,
    me: m.subject === subject,
    ready: m.readyRound === t.round,
    wins: m.wins,
  }));
  const requests =
    owner && valid
      ? t.members.filter((m) => m.status === "pending").map(({ key, name }) => ({ key, name }))
      : [];
  return {
    id: t.id,
    owner,
    code: valid ? t.code : undefined,
    inviteMs: valid ? inviteMs : undefined,
    revision: t.revision,
    round: t.round,
    matchId: t.matchId,
    games: t.games,
    members,
    requests,
  };
}
function seatRound(t: Table, state: LudoState, environment: LudoEnvironment, now: string) {
  const roster = approved(t).filter((m) => m.readyRound === t.round);
  if (roster.length < 2 || roster.length > 4)
    return conflict("At least two players must be ready.");
  const matchId = randomUUID();
  const row: LudoMatchRow = {
    environment,
    matchId,
    mode: t.mode,
    matchOrigin: "room",
    friendTableId: t.id,
    status: "active",
    phase: "awaiting_roll",
    seatCount: roster.length,
    rulesVersion: LUDO_RULESETS_BY_ID[t.mode].rulesVersion,
    currentTurnSeat: 0,
    sixStreak: 0,
    turnDeadlineAt: null,
    revision: 1,
    createdAt: now,
    updatedAt: now,
  };
  state.matches.push(row);
  const seats: LudoState["players"] = [];
  for (const m of roster) seats.push(humanSeat(row, seats, m.subject, m.name, now));
  state.players.push(...seats);
  t.matchId = matchId;
  return publicStateFor(state, row);
}

export async function friendsTable(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  input: TableInput,
  deps: LudoServiceDependencies = {},
) {
  const { action, id, code } = input;
  const lookup: Lookup =
    action === "list"
      ? { subject }
      : action === "request" && code
        ? { code }
        : id && action !== "request"
          ? { id }
          : missing();
  const scope = {
    friends: {
      ...lookup,
      admit: action === "create" || action === "request" ? subject : undefined,
    },
    matchIds: action === "delete" && input.matchId ? [input.matchId] : [],
    matchRowsOnly: true,
    matchTablesOnly: true,
  };
  let publish: LudoMatchState | undefined;
  const operation = async (state: LudoState) => {
    state.friendTables ??= [];
    const tables = state.friendTables;
    if (action === "list")
      return tables
        .filter((t) =>
          t.members.some(
            (m) =>
              m.subject === subject &&
              (m.status === "approved" || Date.parse(t.expiresAt) > Date.now()),
          ),
        )
        .map((t) => view(t, subject));
    const now = new Date().toISOString();
    let table = tables.find((t) => (action === "request" ? t.code === code : t.id === id));
    if (!table && action === "create" && id) {
      table = {
        appId: "ludo",
        environment,
        id,
        owner: subject,
        mode: "classic",
        ...invite(),
        round: 1,
        games: 0,
        matchId: null,
        revision: 0,
        members: [],
      };
      tables.push(table);
    }
    const t = table ?? missing();
    const owner = t.owner === subject;
    const me = t.members.find((m) => m.subject === subject);
    if (action === "create" && !owner) return missing();
    if (action === "request" || action === "create") {
      if (!me) {
        if (Date.parse(t.expiresAt) <= Date.now()) return missing();
        checkTableCap(
          tables.filter((other) => other.id !== t.id),
          subject,
          owner,
        );
        if (t.members.length >= 24) return conflict("Too many requests. Try later.");
        const member: Member = {
          appId: "ludo",
          environment,
          id: t.id,
          subject,
          key: randomUUID(),
          name: sanitizeProfileName(input.name) ?? "Player",
          status: owner ? "approved" : "pending",
          readyRound: null,
          wins: 0,
          lastSeen: now,
        };
        t.members.push(member);
        t.revision++;
      }
      return [view(t, subject)];
    }
    if (action === "read") return [view(t, subject)];
    if (action === "cancel" && me && input.key === me.key) {
      if (me.status === "approved") return [view(t, subject)];
      t.members = t.members.filter((m) => m !== me);
      t.revision++;
      return [];
    }
    if (me?.status !== "approved") return missing();
    if (action === "start") {
      if (me.readyRound !== t.round) return conflict("Mark yourself ready first.");
    } else if (!owner && action !== "ready" && action !== "leave") return missing();
    if (input.round !== t.round) return conflict();
    if ((action === "start" && t.matchId) || (action === "ready" && me.readyRound === t.round))
      return [view(t, subject)];
    if (input.revision !== t.revision) return conflict();
    if (action === "delete") {
      if (t.matchId) {
        if (input.matchId !== t.matchId) return conflict();
        const match =
          state.matches.find((m) => m.matchId === t.matchId && m.friendTableId === t.id) ??
          missing();
        match.status = "abandoned";
        match.revision++;
        match.updatedAt = now;
        match.turnDeadlineAt = null;
        match.friendPause = null;
        publish = publicStateFor(state, match);
      }
      tables.splice(tables.indexOf(t), 1);
      return [];
    }
    if (t.matchId) return conflict("Wait for this game to finish.");
    t.revision++;
    me.lastSeen = now;
    switch (action) {
      case "remove": {
        const member = approved(t).find((m) => m.key === input.key && m.subject !== t.owner);
        if (!member) return missing();
        t.members = t.members.filter((m) => m !== member);
        break;
      }
      case "leave":
        if (owner) return conflict("Only the owner can delete the table.");
        t.members = t.members.filter((m) => m !== me);
        return [];
      case "ready":
        me.readyRound = t.round;
        break;
      case "start":
        publish = seatRound(t, state, environment, now);
        break;
      case "refresh":
        if (Date.parse(t.expiresAt) > Date.now()) return conflict();
        Object.assign(t, invite());
        t.members = approved(t);
        break;
      case "approve":
      case "deny": {
        const pending = t.members.find((m) => m.key === input.key && m.status === "pending");
        if (!pending || Date.parse(t.expiresAt) <= Date.now()) return missing();
        if (action === "deny") t.members = t.members.filter((m) => m !== pending);
        else {
          if (approved(t).length >= 4) return conflict("The table is full.");
          pending.status = "approved";
        }
        break;
      }
      default:
        return missing();
    }
    return [view(t, subject)];
  };
  const tables =
    action === "read" || action === "list"
      ? await store.read(environment, operation, scope)
      : await store.transact(environment, operation, scope);
  if (publish) await publishMatchView(store, environment, publish, deps);
  return { tables };
}
