import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DrizzleLudoAccountData } from "./account-data-drizzle";
import { DrizzleLudoStore } from "./drizzle-store";
import { lastMove, placedGame, tableGame } from "./friend-test-support";
import { friendsTable, type TableInput } from "./friends-table-service";
import { reclaimSeat } from "./reclaim";
import { surrenderMatch } from "./seat-commands";
import { processCommand } from "./service";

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
        await reclaimSeat(store, "debug", b, matchId, randomUUID(), {});
        const finish = await lastMove(store, matchId, a);
        await Promise.all([finish(), finish()]);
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
    const store = new DrizzleLudoStore();
    await reclaimSeat(store, "debug", b, first.matchId, randomUUID(), {});
    await (await lastMove(store, first.matchId, c))();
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
it.skipIf(!url)("combines simultaneous votes once without scoring", async () => {
  const game = await tableGame(new DrizzleLudoStore(), 3);
  const revision = (await game.leave(2)).matchState.friendControls?.electorate;
  await Promise.all([game.act(0, "end", revision), game.act(1, "end", revision)]);
  expect(await game.table()).toMatchObject({ games: 0, matchId: null });
  expect((await game.read()).status).toBe("abandoned");
});
it.skipIf(!url)("gives a simultaneous bot substitution and return to the human", async () => {
  const game = await tableGame(new DrizzleLudoStore());
  const revision = (await game.leave(0)).matchState.friendControls?.electorate;
  const [bot, back] = await Promise.allSettled([game.act(1, "bot", revision, 0), game.back(0)]);
  expect(back.status).toBe("fulfilled");
  if (bot.status === "rejected") expect(bot.reason.message).toContain("changed");
  expect((await game.read()).friendControls).toMatchObject({ away: [], bots: [] });
});
it.skipIf(!url)("serializes pause with an in-flight move", async () => {
  const store = new DrizzleLudoStore(),
    game = await tableGame(store);
  await game.roll(0, 6);
  const [pause, move] = await Promise.allSettled([
    game.leave(1),
    processCommand(store, "debug", game.seats[0], {
      matchId: game.matchId,
      type: "move_token",
      tokenId: 0,
      idempotencyKey: randomUUID(),
    }),
  ]);
  if (pause.status === "rejected") throw pause.reason;
  const state = await game.read();
  expect(state.friendControls?.away).toEqual([1]);
  expect(state.players[0].tokens).toEqual(pause.value.matchState.players[0].tokens);
  if (move.status === "rejected") expect(move.reason.message).toContain("paused");
});
it.skipIf(!url)("retains concurrent check-ins without advancing gameplay revision", async () => {
  const store = new DrizzleLudoStore();
  const game = await tableGame(store, 4);
  await Promise.all(game.seats.map((_, seat) => game.act(seat, "check")));
  const row = await store.read("debug", async (s) =>
    s.matches.find((m) => m.matchId === game.matchId),
  );
  expect(row?.revision).toBe(1);
  expect(Object.keys(row?.friendPause?.seen ?? {})).toEqual(["0", "1", "2", "3"]);
});

for (const count of [3, 4]) {
  it.skipIf(!url)(
    `preserves the first win after leaving and missing check-ins with ${count} seats`,
    async () => {
      const store = new DrizzleLudoStore();
      const game = await placedGame(store, count);
      const state = await game.read();
      expect(state.winnerOrder).toEqual([0]);
      expect(state.currentPlayerIndex).not.toBe(0);
      expect(state.friendControls?.away).toEqual([]);
      const revision = (await game.leave(1)).matchState.friendControls?.electorate;
      await expect(game.act(2, "bot", revision, 0)).rejects.toThrow();
      await game.back(1);
      await (await lastMove(store, game.matchId, game.seats[0]))();
      expect((await game.table()).members?.map((m) => m.wins)).toEqual([
        1,
        ...Array(count - 1).fill(0),
      ]);
    },
  );
}
