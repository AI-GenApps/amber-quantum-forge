import { expect, test } from "bun:test";
import type { Env } from "../src/http";
import { partyRoute } from "../src/party-route";
import { clearLegacy, partyKind } from "../src/party-storage";
import { gameCommand } from "../src/saved-game";
import { SavedParty } from "../src/saved-party";
import { day, type Saved } from "../src/saved-state";
import { fixture } from "./saved-fixture";

function room(table = false) {
  const { s, sql, storage, begin, db } = fixture(table ? "poker" : "tic-tac-toe");
  if (table) begin();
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
  s.inviteUntil = 0;
  for (const m of s.members) m.online = false;
  expect(await party.run()).toBeTrue();
  expect(alarm()).toBe(s.expires);
  s.createdAt = Date.now() - 90 * day;
  s.expires = s.createdAt + 90 * day;
  expect(await party.run()).toBeFalse();
  expect(data.size).toBe(0);
  expect(alarm()).toBeNull();
  expect(await party.run()).toBeFalse();
  expect(() => sql.query("SELECT * FROM results").all()).toThrow();
});
test("unknown versions remain untouched even after expiry", async () => {
  for (const key of ["schema", "codec"]) {
    const { party, s, data } = room();
    Object.assign(s, { [key]: 2, createdAt: 1, expires: 1 + 90 * day });
    expect(await party.run()).toBeFalse();
    expect(data.get("savedParty")).toEqual(s);
  }
});
test("SQL insertion, totals and structured state roll back together", async () => {
  const { party, s, data, sql, db } = room(true);
  sql.run(
    "CREATE TRIGGER broken BEFORE INSERT ON totals BEGIN SELECT RAISE(ABORT,'interrupted'); END",
  );
  const fold = () =>
    party.run((current, now) => {
      const actor = current.members.find((m) => m.seat === current.table?.turn);
      if (!actor || !current.active) throw Error("Missing actor or match");
      const accepted = gameCommand(
        current,
        actor,
        {
          type: "move",
          action: "fold",
          seq: 0,
          matchId: current.active.matchId,
          revision: current.revision,
          generation: current.generation,
        },
        db,
        now,
      );
      if (!accepted) throw Error("Fold rejected");
      return "write";
    });
  await expect(fold()).rejects.toThrow("interrupted");
  expect(sql.query("SELECT * FROM results").all()).toEqual([]);
  expect(data.get("savedParty")).toEqual(s);
  sql.run("DROP TRIGGER broken");
  await fold();
  expect(data.get("savedParty")?.table?.seq).toBe(1);
  expect(data.get("savedParty")?.nextOrdinal).toBe(2);
  expect(sql.query("SELECT * FROM results").all()).toHaveLength(1);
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
    { savedParty: { ...s, schema: 2 } },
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
test("history and result limits apply before the storage transaction", async () => {
  const keys: string[] = [];
  const ctx = { id: { toString: () => "room" } } as unknown as DurableObjectState;
  const env = {
    BUDGET: {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        return { success: false };
      },
    },
  } as unknown as Env;
  const handler = new SavedParty({ ...ctx, storage: { sql: {} } } as DurableObjectState, env);
  const codes: number[] = [];
  const socket = {
    deserializeAttachment: () => ({ connection: "member", until: 0, count: 0, start: Date.now() }),
    serializeAttachment: () => {},
    close: (code: number) => codes.push(code),
  } as unknown as WebSocket;
  await handler.message(
    socket,
    JSON.stringify({ type: "history", scope: "room", requestId: "0".repeat(64) }),
  );
  await handler.message(
    socket,
    JSON.stringify({
      type: "finish",
      matchId: "1".repeat(64),
      game: "tic-tac-toe",
      winnerId: null,
    }),
  );
  expect(keys).toEqual(["party:history:room", "party:finish:room"]);
  expect(codes).toEqual([4013, 4013]);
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
  expect(seen).toEqual(["party:create:192.0.2.1"]);
});
