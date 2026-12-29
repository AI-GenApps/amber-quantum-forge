import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DrizzleLudoAccountData } from "./account-data-drizzle";
import { DrizzleLudoStore } from "./drizzle-store";
import { friendsTable, type TableInput } from "./friends-table-service";
import { surrenderMatch } from "./seat-commands";

const url = process.env.LUDO_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
it.skipIf(!url)(
  "serializes starts and finishes, persists scores and erases active players",
  async () => {
    const id = randomUUID(),
      a = randomUUID(),
      b = randomUUID();
    const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
      (await friendsTable(new DrizzleLudoStore(), "debug", subject, { ...extra, action, id }))
        .tables[0];
    const created = await call(a, "create");
    await call(b, "request", { code: created.code });
    const owner = await call(a, "read");
    await call(a, "approve", { ...owner, key: owner.requests?.[0].key });
    for (let i = 0; i < 2; i++) {
      const ready = await call(b, "ready", await call(a, "ready", await call(a, "read")));
      const starts = await Promise.all([call(a, "start", ready), call(a, "start", ready)]);
      expect(starts[0].matchId).toBe(starts[1].matchId);
      const table = await call(b, "list");
      const matchId = table.matchId;
      if (!matchId) throw new Error("Table did not start");
      const store = new DrizzleLudoStore();
      if (i === 0) {
        const key = randomUUID();
        await Promise.all([1, 2].map(() => surrenderMatch(store, "debug", b, matchId, key)));
        expect(await call(a, "read")).toMatchObject({
          games: 1,
          members: [{ wins: 1 }, { wins: 0 }],
        });
      } else {
        const data = new DrizzleLudoAccountData();
        await data.erase(b, `deleted-${b}`);
        expect(await call(a, "read")).toMatchObject({
          games: 1,
          matchId: null,
          members: [{ wins: 1 }],
        });
        await data.erase(a, `deleted-${a}`);
        await expect(call(a, "read")).rejects.toThrow();
      }
    }
  },
);

function setup() {
  const id = randomUUID(),
    host = randomUUID(),
    b = randomUUID(),
    c = randomUUID(),
    d = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(new DrizzleLudoStore(), "debug", subject, { ...extra, id, action }))
      .tables[0];
  async function group() {
    const { code } = await call(host, "create");
    for (const subject of [b, c, d]) {
      const { key } = await call(subject, "request", { code });
      await call(host, "approve", { ...(await call(host, "read")), key });
    }
    return call(c, "ready", await call(b, "ready", await call(host, "read")));
  }
  return { host, b, c, d, call, group };
}
it.skipIf(!url)(
  "seats only ready players without the host and retains scores through removal",
  async () => {
    const { host, b, c, d, call, group } = setup();
    const ready = await group();
    await expect(call(host, "start", ready)).rejects.toThrow("ready");
    const [first, second] = await Promise.all([call(b, "start", ready), call(c, "start", ready)]);
    if (!first.matchId) throw new Error("Missing match");
    expect(second.matchId).toBe(first.matchId);
    expect(first.members?.filter((m) => m.ready)).toHaveLength(2);
    await expect(call(b, "delete", first)).rejects.toThrow();
    const key = (await call(host, "read")).members?.find((m) => !m.ready && !m.me)?.key;
    await expect(call(host, "remove", { ...first, key })).rejects.toThrow();
    await surrenderMatch(new DrizzleLudoStore(), "debug", b, first.matchId, randomUUID());
    const done = await call(host, "read");
    expect(done.members).toHaveLength(4);
    expect((await call(c, "read")).members?.find((m) => m.me)?.wins).toBe(1);
    await expect(call(b, "remove", { ...done, key })).rejects.toThrow();
    const after = await call(host, "remove", { ...done, key });
    expect(after.members).toHaveLength(3);
    expect((await call(c, "read")).members?.find((m) => m.me)?.wins).toBe(1);
    await expect(call(d, "read")).rejects.toThrow();
    expect((await call(d, "request", { code: after.code })).pending).toBe(true);
  },
);
it.skipIf(!url)("serializes removal against start", async () => {
  const { host, b, call, group } = setup();
  const ready = await group();
  const view = await call(host, "read");
  const key = view.members?.find((m) => m.ready)?.key;
  const outcomes = await Promise.allSettled([
    call(host, "remove", { ...view, key }),
    call(b, "start", ready),
  ]);
  expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
  const result = await call(host, "read");
  expect(result.members).toHaveLength(result.matchId ? 4 : 3);
});
it.skipIf(!url)("cancellation cannot remove an approved player or a later request", async () => {
  const { host, b, c, call } = setup();
  const { code } = await call(host, "create");
  const old = await call(b, "request", { code });
  expect(await call(b, "list")).toEqual(old);
  await expect(call(c, "cancel", old)).rejects.toThrow();
  expect(await call(b, "cancel", old)).toBeUndefined();
  const next = await call(b, "request", { code });
  await expect(call(b, "cancel", old)).rejects.toThrow();
  const view = await call(host, "read");
  const [cancel, approve] = await Promise.allSettled([
    call(b, "cancel", next),
    call(host, "approve", { ...view, key: next.key }),
  ]);
  if (cancel.status === "rejected") throw cancel.reason;
  if (approve.status === "fulfilled") {
    expect(cancel.value.members).toHaveLength(2);
    expect((await call(b, "read")).members).toHaveLength(2);
  } else {
    expect(cancel.value).toBeUndefined();
    await expect(call(b, "read")).rejects.toThrow();
  }
});
it.skipIf(!url)("caps simultaneous ownership and pending requests across stores", async () => {
  const host = randomUUID(),
    guest = randomUUID();
  const stores = Array.from({ length: 11 }, () => setup());
  const created = await Promise.allSettled(stores.map((s) => s.call(host, "create")));
  expect(created.filter((r) => r.status === "fulfilled")).toHaveLength(10);
  expect(created.find((r) => r.status === "rejected")?.reason.message).toContain("10 tables");
  const results = await Promise.allSettled(
    created.flatMap((r, i) =>
      r.status === "fulfilled" ? [stores[i].call(guest, "request", { code: r.value.code })] : [],
    ),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
  expect(results.find((r) => r.status === "rejected")?.reason.message).toContain("5 pending");
});
it.skipIf(!url)("shares attempt budgets across store instances", async () => {
  const subject = randomUUID();
  const results = await Promise.all(
    Array.from({ length: 15 }, () => new DrizzleLudoStore().takeTableAttempt("debug", subject)),
  );
  expect(results.filter(Boolean)).toHaveLength(12);
});
it.skipIf(!url)(
  "erasing a sitting guest preserves play but erasing the absent host closes it",
  async () => {
    const { host, b, d, call, group } = setup();
    const game = await call(b, "start", await group());
    const data = new DrizzleLudoAccountData();
    expect(await data.matchesOf(d)).toEqual([]);
    await data.erase(d, `deleted-${d}`);
    expect((await call(b, "read")).matchId).toBe(game.matchId);
    expect(await data.matchesOf(host)).toMatchObject([{ matchId: game.matchId, live: true }]);
    await data.erase(host, `deleted-${host}`);
    await expect(call(b, "read")).rejects.toThrow();
    expect(await data.matchesOf(b)).toMatchObject([{ matchId: game.matchId, live: false }]);
  },
);
