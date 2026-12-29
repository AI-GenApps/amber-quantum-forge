import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { InMemoryLudoAccountData } from "./account-data-memory";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { LUDO_RULESETS_BY_ID, pathLength } from "./engine";
import { lastMove } from "./friend-test-support";
import { friendsTable, type TableInput } from "./friends-table-service";
import { InMemoryLudoStore } from "./memory-store";
import { reclaimSeat } from "./reclaim";
import { surrenderMatch } from "./seat-commands";
import { createMatch, getMatchState, joinMatch, processCommand } from "./service";

it("requires approval, keeps scores across restart and never settles table rounds", async () => {
  let store = new InMemoryLudoStore();
  const economy = new InMemoryLudoEconomyStore();
  const id = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(store, "debug", subject, { ...extra, action, id })).tables[0];
  const created = await call("a", "create");
  expect(created.code).toHaveLength(8);
  await expect(call("b", "read")).rejects.toThrow();
  const pending = await call("b", "request", { code: created.code });
  expect(pending.members).toBeUndefined();
  await expect(call("b", "ready", pending)).rejects.toThrow();
  const owner = await call("a", "read");
  const applicant = owner.requests?.[0].key;
  await expect(call("b", "approve", { ...owner, key: applicant })).rejects.toThrow();
  await call("a", "approve", { ...owner, key: applicant });
  for (const quitter of ["b", "a"]) {
    const table = await call("a", "read");
    const first = await call("a", "ready", table);
    const ready = await call("b", "ready", first);
    const starts = await Promise.allSettled([call("a", "start", ready), call("a", "start", ready)]);
    expect(starts.some((s) => s.status === "fulfilled")).toBe(true);
    const matchId = (await call("a", "read")).matchId;
    if (!matchId) throw new Error("Missing match");
    await expect(
      joinMatch(store, "debug", { subject: "outsider", matchId, idempotencyKey: randomUUID() }),
    ).rejects.toThrow();
    const key = randomUUID();
    for (let i = 0; i < 2; i++) {
      const result = await surrenderMatch(store, "debug", quitter, matchId, key, {
        economyStore: economy,
      });
      expect(result.matchState.friendTableId).toBe(id);
    }
    await reclaimSeat(store, "debug", quitter, matchId, randomUUID(), {});
    const finish = await lastMove(store, matchId, quitter === "a" ? "b" : "a", {
      economyStore: economy,
    });
    await finish();
    expect((await finish()).idempotent).toBe(true);
    const state = await store.read("debug", async (s) => s);
    expect(state.matches).toHaveLength((table.games ?? 0) + 1);
    store = new InMemoryLudoStore({ debug: state });
    const after = await call("a", "read");
    expect(after.games).toBe((table.games ?? 0) + 1);
    expect(after.members?.every((m) => !m.ready)).toBe(true);
    for (const subject of ["a", "b"]) {
      expect(await economy.listWalletTransactions("debug", subject, "coins")).toEqual([]);
    }
  }
  expect((await call("b", "read")).members?.map((m) => m.wins)).toEqual([1, 1]);
  const account = new InMemoryLudoAccountData(store, economy);
  await account.erase("b", "deleted-b");
  expect((await call("a", "read")).members).toHaveLength(1);
  await account.erase("a", "deleted-a");
  expect(await call("a", "list")).toBeUndefined();
});

it("keeps all four seats unrated through rolls, quits, wins, rematches and deletion", async () => {
  const store = new InMemoryLudoStore();
  const economy = new InMemoryLudoEconomyStore();
  const id = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(store, "debug", subject, { ...extra, action, id })).tables[0];
  let table = await call("host", "create");
  const people = ["host", "b", "c", "d"];
  for (const subject of people.slice(1)) {
    await call(subject, "request", { code: table.code });
    const read = await call("host", "read");
    table = await call("host", "approve", { ...read, key: read.requests?.[0].key });
  }
  for (const winner of [...people, "abort"]) {
    await expect(call("host", "start", table)).rejects.toThrow();
    for (const p of people) table = await call(p, "ready", table);
    table = await call("host", "start", table);
    const matchId = table.matchId;
    if (!matchId) throw new Error("No match");
    const result = await processCommand(
      store,
      "debug",
      "host",
      { type: "roll_dice", matchId, idempotencyKey: randomUUID() },
      { economyStore: economy, diceSource: { rollDie: () => 1 } },
    );
    expect(result.matchState.deadlineAt).toBeNull();
    await expect(call("b", "leave", table)).rejects.toThrow();
    if (winner === "abort") {
      await call("host", "delete", table);
      const match = await store.read("debug", async (s) =>
        s.matches.find((m) => m.matchId === matchId),
      );
      expect(match).toMatchObject({ friendTableId: id, status: "abandoned" });
      await expect(call("b", "read")).rejects.toThrow();
      break;
    }
    for (const p of people.filter((p) => p !== winner)) {
      const quit = await surrenderMatch(store, "debug", p, matchId, randomUUID(), {
        economyStore: economy,
      });
      expect(quit.matchState.deadlineAt).toBeNull();
      expect(quit.matchState.friendControls?.away).toHaveLength(1);
      await reclaimSeat(store, "debug", p, matchId, randomUUID(), {});
    }
    await (await lastMove(store, matchId, winner, { economyStore: economy }))();
    table = await call("host", "read");
    for (const p of people) {
      expect(await economy.getBalance("debug", p, "coins")).toBe(0);
      expect(await economy.getBalance("debug", p, "diamonds")).toBe(0);
      expect(await economy.listWalletTransactions("debug", p, "coins")).toEqual([]);
      expect(await economy.getProgression("debug", p)).toBeNull();
    }
    expect(await economy.getEscrow("debug", matchId)).toBeNull();
    if (winner === "d") expect(table.members?.map((m) => m.wins)).toEqual([1, 1, 1, 1]);
  }
});

it("denies, expires, reopens and requires approval again after departure", async () => {
  const store = new InMemoryLudoStore();
  const id = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(store, "debug", subject, { ...extra, action, id })).tables[0];
  const created = await call("host", "create");
  await call("guest", "request", { code: created.code });
  const read = await call("host", "read");
  await call("host", "deny", { ...read, key: read.requests?.[0].key });
  await expect(call("guest", "read")).rejects.toThrow();
  await call("guest", "request", { code: created.code });
  const again = await call("host", "read");
  await expect(
    call("host", "approve", { ...again, key: read.requests?.[0].key }),
  ).rejects.toThrow();
  await call("host", "approve", { ...again, key: again.requests?.[0].key });
  const saved = await call("guest", "list");
  expect(saved.members).toHaveLength(2);
  await call("guest", "leave", saved);
  await expect(call("guest", "read")).rejects.toThrow();
  expect((await call("guest", "request", { code: created.code })).pending).toBe(true);
  const current = await call("host", "read");
  await store.transact("debug", async (state) => {
    const table = state.friendTables?.[0];
    if (table) table.expiresAt = new Date(0).toISOString();
  });
  await expect(call("guest", "read")).rejects.toThrow();
  await expect(
    call("host", "approve", { ...current, key: current.requests?.[0].key }),
  ).rejects.toThrow();
  const expired = await call("host", "read");
  expect(expired.inviteMs).toBeUndefined();
  expect(expired.code).toBeUndefined();
  const refreshed = await call("host", "refresh", current);
  expect(refreshed.requests).toEqual([]);
  expect(refreshed.inviteMs).toBeGreaterThan(86390000);
  expect(refreshed.inviteMs).toBeLessThanOrEqual(86400000);
  expect(refreshed.code).not.toBe(created.code);
  await expect(call("host", "refresh", current)).rejects.toThrow();
  await expect(call("guest", "request", { code: created.code })).rejects.toThrow();
});

it("scores a normal Classic finish once without calling reward settlement, even on a later read", async () => {
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  const reward = vi.spyOn(economyStore, "claimFreePlayWinWithCap");
  const id = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(store, "debug", subject, { ...extra, action, id })).tables[0];
  const host = await call("host", "create");
  await call("guest", "request", { code: host.code });
  const read = await call("host", "read");
  const approved = await call("host", "approve", { ...read, key: read.requests?.[0].key });
  const ready = await call("guest", "ready", await call("host", "ready", approved));
  const { matchId } = await call("host", "start", ready);
  if (!matchId) throw new Error("Missing match");
  let { matchState: state } = await getMatchState(store, "debug", "host", matchId, {
    economyStore,
  });
  const home = pathLength(LUDO_RULESETS_BY_ID.classic);
  for (let step = 0; step < 150 && state.status === "active"; step++) {
    const actor = state.currentPlayerIndex === 0 ? "host" : "guest";
    const token = state.players[0].tokens.find((t) => t.pathPosition < home);
    if (!token) throw new Error("No remaining token");
    const roll =
      actor === "guest" ? 1 : token.pathPosition < 0 ? 6 : Math.min(5, home - token.pathPosition);
    const deps = { economyStore, diceSource: { rollDie: () => roll } };
    const rolled = await processCommand(
      store,
      "debug",
      actor,
      { matchId, type: "roll_dice", idempotencyKey: randomUUID() },
      deps,
    );
    state = rolled.matchState;
    if (state.phase === "awaiting_move") {
      state = (
        await processCommand(
          store,
          "debug",
          actor,
          { matchId, type: "move_token", tokenId: token.id, idempotencyKey: randomUUID() },
          deps,
        )
      ).matchState;
    }
    expect(state.deadlineAt).toBeNull();
  }
  expect(state.status).toBe("finished");
  for (const subject of ["host", "guest"])
    await getMatchState(store, "debug", subject, matchId, { economyStore });
  expect(await call("guest", "read")).toMatchObject({
    games: 1,
    members: [{ wins: 1 }, { wins: 0 }],
  });
  expect(reward).not.toHaveBeenCalled();
});

it("blocks direct entry even when a marked match is waiting with a free seat", async () => {
  const store = new InMemoryLudoStore();
  const { matchState } = await createMatch(
    store,
    "debug",
    { subject: "host", seats: 2, mode: "classic", idempotencyKey: randomUUID() },
    "room",
  );
  await store.transact("debug", async (state) => {
    state.matches[0].friendTableId = randomUUID();
  });
  await expect(
    joinMatch(store, "debug", {
      subject: "stranger",
      matchId: matchState.matchId,
      idempotencyKey: randomUUID(),
    }),
  ).rejects.toThrow("Match is not accepting new players");
});
