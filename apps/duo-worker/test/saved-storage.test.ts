import { expect, test } from "bun:test";
import { savedSupport } from "@repo/duo-protocol/saved-party";
import type { Env } from "../src/http";
import { digest, random } from "../src/http";
import { partyRoute } from "../src/party-route";
import { clearLegacy, partyKind } from "../src/party-storage";
import { SavedParty } from "../src/saved-party";
import { day, type Saved } from "../src/saved-state";
import { fixture } from "./saved-fixture";

function room(table = false, game: "poker" | "checkers" | "dot-bloom" = "poker") {
  const { s, sql, storage, begin, db } = fixture(table ? game : "tic-tac-toe");
  if (table) begin();
  sql.run("UPDATE saved_meta SET played=?", [s.lastPlayedAt]);
  let alarm: number | null = null;
  const data = new Map<string, Saved>([["savedParty", s]]);
  const ctx = {
    getWebSockets: () => [],
    storage: {
      sql: storage,
      kv: {
        list: () => data.entries(),
        get: (key: string) => structuredClone(data.get(key)),
        put: (key: string, value: Saved) => data.set(key, structuredClone(value)),
        delete: (key: string) => data.delete(key),
      },
      transactionSync: (fn: () => unknown) => sql.transaction(fn)(),
      getAlarm: async () => alarm,
      setAlarm: async (at: number) => {
        alarm = at;
      },
      deleteAlarm: async () => {
        alarm = null;
      },
    },
  } as unknown as DurableObjectState;
  return { ctx, party: new SavedParty(ctx, {} as Env), s, sql, data, db, alarm: () => alarm };
}
test("creation flag off still reads saved data and repairs a missing alarm until day 90", async () => {
  const { party, s, sql, data, alarm } = room();
  expect((await party.create(new Request("https://example.com"))).status).toBe(400);
  s.createdAt = Date.now() - 3 * day;
  s.expires = s.createdAt + 90 * day;
  sql.run("UPDATE saved_meta SET created=?", [s.createdAt]);
  s.inviteUntil = 0;
  s.invite = "";
  for (const m of s.members) {
    m.online = false;
    m.awaySince = Date.now();
  }
  expect(await party.run()).toBeTrue();
  expect(alarm()).toBe(s.expires);
  s.createdAt = Date.now() - 90 * day;
  s.expires = s.createdAt + 90 * day;
  sql.run("UPDATE saved_meta SET created=?", [s.createdAt]);
  expect(await party.run()).toBeFalse();
  expect(data.size).toBe(0);
  expect(alarm()).toBeNull();
  expect(await party.run()).toBeFalse();
  expect(() => sql.query("SELECT * FROM results").all()).toThrow();
});
test("unknown versions remain untouched even after expiry", async () => {
  for (const key of ["schema", "codec"]) {
    const { party, s, data } = room();
    Object.assign(s, { [key]: 3, createdAt: 1, expires: 1 + 90 * day });
    expect(await party.run()).toBeFalse();
    expect(data.get("savedParty")).toEqual(s);
  }
});
test("only unversioned legacy state reaches legacy cleanup", () => {
  const { s } = fixture();
  const legacy = { members: s.members, pending: [], expires: s.expires };
  const kind = (values: Record<string, unknown>) =>
    partyKind({ list: () => Object.entries(values) } as unknown as SyncKvStorage);
  expect(kind({})).toBe("empty");
  expect(kind({ party: legacy })).toBe("legacy");
  expect(kind({ savedParty: s })).toBe("saved");
  for (const entry of [
    { party: s },
    { party: null },
    { party: { ...legacy, version: "future" } },
    { party: legacy, savedParty: s },
    { future: {} },
    { savedParty: { ...s, codec: 2 } },
    { savedParty: { ...s, schema: 3 } },
  ])
    expect(kind(entry)).toBe("unknown");
});

test("legacy cleanup leaves saved or unfamiliar room data and alarms intact", async () => {
  const { party, ctx, data, s, alarm } = room();
  await party.run();
  const at = alarm();
  for (const key of ["savedParty", "future", "party"]) {
    data.clear();
    data.set(key, s);
    await clearLegacy(ctx.storage);
    expect(data.get(key)).toEqual(s);
    expect(alarm()).toBe(at);
  }
});
test("creation uses its own IP budget before allocating an object", async () => {
  const seen: string[] = [];
  const env = {
    PARTIES: {},
    PARTY_GAME: "snakes-ladders",
    PARTY_MAX: 5,
    BUDGET: {
      limit: async ({ key }: { key: string }) => {
        seen.push(key);
        return { success: false };
      },
    },
  } as unknown as Env;
  const url = new URL("https://example.com/api/duo/v2/parties");
  const req = new Request(url.href, {
    method: "POST",
    headers: {
      "CF-Connecting-IP": "192.0.2.1",
      "Content-Type": "application/json",
      "Content-Length": "2",
    },
    body: "{}",
  });
  expect((await partyRoute(req, env, url)).status).toBe(429);
  const summary = new URL(`${url.href}/${random()}/summary`);
  expect((await partyRoute(req, env, summary)).status).toBe(429);
  expect(seen).toEqual(["party:create:192.0.2.1", "party:summary:192.0.2.1"]);
});
test("summary reads private tables without changing epochs, lifetime or presence", async () => {
  const { party, s, data, db, sql } = room(true);
  const secret = random(),
    invite = random();
  if (!s.members[0] || !s.active) throw Error("Missing host or match");
  s.members[0].hash = await digest(secret);
  s.invite = await digest(invite);
  sql.run("INSERT INTO invitations VALUES(?)", [s.invite]);
  const before = structuredClone(s);
  const summary = (key: string, body = "{}") =>
    party.fetch(
      new Request("https://example.com/summary", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}` },
        body,
      }),
    );
  const reply = await summary(secret);
  expect(reply.status).toBe(200);
  expect(reply.headers.get("Cache-Control")).toBe("no-store");
  expect(await reply.json()).toEqual({
    you: s.hostId,
    standings: db.standings(s),
    unfinished: "poker",
    turn: s.table?.turn,
  });
  expect(await (await summary(invite)).json()).toEqual(savedSupport);
  expect((await summary(random())).status).toBe(403);
  expect((await summary(secret, "[]")).status).toBe(400);
  expect(data.get("savedParty")).toEqual(before);
  s.lastPlayedAt = s.createdAt = Date.now() - 91 * day;
  s.active.startedAt = s.createdAt;
  s.expires = s.createdAt + 90 * day;
  sql.run("UPDATE saved_meta SET created=?", [s.createdAt]);
  expect((await summary(secret)).status).toBe(409);
  sql.run("UPDATE saved_meta SET played=?", [s.lastPlayedAt]);
  expect((await summary(secret)).status).toBe(410);
});
test("unsupported SQL migrations and malformed expired rooms cannot be deleted", async () => {
  for (const bad of ["sql", "active", "missing", "turn", "ordinal"]) {
    const { party, s, data, sql } = room(true);
    if (bad === "sql") sql.run("UPDATE saved_meta SET version=3");
    else if (bad === "active") s.active = null;
    else if (bad === "missing") sql.run("DROP TABLE saved_meta");
    else if (bad === "turn" && s.table) s.table.turn = 3;
    else s.nextOrdinal = 2;
    s.lastPlayedAt = s.createdAt = Date.now() - 91 * day;
    if (s.active) s.active.startedAt = s.createdAt;
    s.expires = s.createdAt + 90 * day;
    const before = structuredClone(s);
    expect(await party.run(() => "delete")).toBeFalse();
    expect(data.get("savedParty")).toEqual(before);
    expect(sql.query("SELECT * FROM results").all()).toEqual([]);
  }
});
test("alarm isolates damage without rewriting identities, and expiry needs corroboration", async () => {
  const { s, data, party } = room(true);
  if (s.table?.game !== "poker") throw Error("Missing poker");
  s.table.state.dealer = 900;
  expect(await party.run()).toBeTrue();
  const recovered = data.get("savedParty");
  expect(recovered?.phase).toBe("lobby");
  expect(recovered?.members.map((m) => m.id)).toEqual(s.members.map((m) => m.id));
  expect(recovered).toHaveProperty("quarantine");
});
test("alarm backoff survives hibernation", async () => {
  const { ctx, alarm } = room();
  const schedule = ctx.storage.setAlarm;
  for (let i = 0; i < 15; i++) {
    let fail = true;
    ctx.storage.setAlarm = async (at) => {
      if (fail) {
        fail = false;
        throw Error("outage");
      }
      await schedule(at);
    };
    await new SavedParty(ctx, {} as Env).run();
  }
  expect(alarm() ?? 0).toBeGreaterThan(Date.now() + 3600000);
});
test("an unrecorded invitation or a retired invitation in member data blocks writes", async () => {
  for (const missing of [true, false]) {
    const { party, s, data, sql } = room();
    const host = s.members[0];
    if (!host) throw Error("Missing host");
    if (missing) sql.run("DELETE FROM invitations");
    else sql.run("INSERT INTO invitations VALUES(?)", [host.hash]);
    const before = structuredClone(s);
    expect(await party.run(() => "delete")).toBeFalse();
    expect(data.get("savedParty")).toEqual(before);
  }
});
test("missing playing round recovers and unreadable lobby still schedules expiry", async () => {
  for (const damaged of [true, false]) {
    const { party, s, alarm, data } = room(true);
    s.active = null;
    delete s.table;
    if (damaged) Object.assign(s, { members: null });
    expect(await party.run()).toBe(!damaged);
    if (damaged) expect(alarm()).toBe(s.expires);
    else expect(data.get("savedParty")?.phase).toBe("lobby");
  }
});
test("expiry respects active timestamps and unknown rules even when clocks agree", async () => {
  for (const kind of ["recent", "unknown", "damaged"]) {
    const { party, s, sql, data } = room(true);
    if (!s.active || s.table?.game !== "poker") throw Error("Missing match");
    s.createdAt = s.lastPlayedAt = Date.now() - 91 * day;
    s.expires = s.createdAt + 90 * day;
    sql.run("UPDATE saved_meta SET created=?,played=?", [s.createdAt, s.createdAt]);
    if (kind !== "recent") s.active.startedAt = s.createdAt;
    if (kind === "unknown") Object.assign(s.active, { rulesVersion: 2 });
    s.table.state.dealer = 900;
    await party.run();
    expect(data.has("savedParty")).toBe(kind !== "damaged");
  }
});
test("unknown SQL layout is never queried for current columns or marked for retry", async () => {
  const { sql, party, alarm } = room(true);
  sql.run("UPDATE saved_meta SET version=3; ALTER TABLE saved_meta RENAME COLUMN played TO future");
  expect(await party.run()).toBeFalse();
  expect(sql.query("SELECT failures FROM saved_meta").get()).toEqual({ failures: 0 });
  expect(alarm()).toBeNull();
});
for (const game of ["checkers", "dot-bloom"] as const)
  test(`alarm isolates a stalled ${game} game`, async () => {
    const { party, s, data } = room(true, game);
    const board = s.table?.state as { squares: number[]; owner: unknown[]; dots: number[] };
    if (game === "checkers") board.squares.fill(0);
    else {
      board.owner.fill(null);
      board.dots.fill(0);
    }
    await party.run();
    expect(data.get("savedParty")?.phase).toBe("lobby");
  });
