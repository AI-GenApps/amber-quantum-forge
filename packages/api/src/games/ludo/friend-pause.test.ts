import { afterEach, expect, it, vi } from "vitest";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { lastMove, placedGame, tableGame } from "./friend-test-support";
import { InMemoryLudoStore } from "./memory-store";
import { advanceMatch } from "./sweep";

afterEach(() => vi.useRealTimers());
function clock() {
  vi.useFakeTimers();
  const origin = Date.now();
  return (s: number) => vi.setSystemTime(origin + s * 1000);
}
it("detects stale seats before check-in and leaves an empty table paused indefinitely", async () => {
  const at = clock();
  const g = await tableGame(new InMemoryLudoStore());
  at(45);
  await g.act(0, "check");
  const c = (await g.read()).friendControls;
  expect(c?.away).toEqual([0, 1]);
  expect(c?.until).toBe(Date.now() + 300000);
  at(500);
  await expect(g.act(0, "end", c?.electorate)).rejects.toThrow();
  expect((await g.read()).friendControls).toEqual(c);
  await g.back(0);
  const next = (await g.read()).friendControls;
  await g.act(0, "wait", next?.electorate);
  expect((await g.read()).friendControls?.until).toBe(Date.now() + 300000);
  await g.act(0, "end", next?.electorate);
  expect(await g.table()).toMatchObject({ games: 0, matchId: null });
});
it("requires a fresh majority after a return, freezes the roll until everyone returns", async () => {
  const g = await tableGame(new InMemoryLudoStore(), 4);
  await g.leave(3);
  const revision = (await g.leave(2)).matchState.friendControls?.electorate;
  await g.act(0, "end", revision);
  await g.act(0, "end", revision);
  expect((await g.read()).friendControls?.votes).toEqual([0]);
  await g.back(2);
  await expect(g.act(1, "end", revision)).rejects.toThrow();
  expect((await g.read()).friendControls).toMatchObject({ votes: [], away: [3] });
  await expect(g.roll(0)).rejects.toThrow("paused");
  await g.back(3);
  expect((await g.roll(0)).matchState.currentPlayerIndex).toBe(1);
});
it("requires another player after 90 seconds and restarts the grace period on answer or progress", async () => {
  const at = clock();
  const g = await tableGame(new InMemoryLudoStore());
  const beat = async (s: number) => {
    at(s);
    await g.act(0, "check");
    await g.act(1, "check");
  };
  for (const t of [30, 60, 89]) await beat(t);
  await expect(g.act(1, "ask", 1)).rejects.toThrow();
  await beat(90);
  await expect(g.act(0, "ask", 1)).rejects.toThrow();
  await g.act(1, "ask", 1);
  await beat(119);
  await g.act(0, "answer", 2);
  for (const t of [149, 179, 208]) await beat(t);
  await expect(g.act(1, "ask", 3)).rejects.toThrow();
  await beat(209);
  await g.act(1, "ask", 3);
  await g.roll(0);
  for (const t of [239, 269, 299]) await beat(t);
  await g.act(0, "ask", 5);
  await beat(328);
  expect((await g.read()).friendControls?.away).toEqual([]);
  await beat(329);
  expect((await g.read()).friendControls?.away).toEqual([1]);
});
it("persists a pause on a stale read or roll and never rolls through it", async () => {
  for (const read of [true, false]) {
    const at = clock();
    const store = new InMemoryLudoStore();
    const game = await tableGame(store);
    at(30);
    await game.act(0, "check");
    at(45);
    if (read) await game.read();
    else await expect(game.roll(0)).rejects.toThrow("paused");
    expect(await store.read("debug", async (s) => s.matches[0].friendPause?.away)).toEqual([1]);
    expect((await game.read()).currentRoll).toBeNull();
    vi.useRealTimers();
  }
});
it("counts a bot finish once without wins or rewards", async () => {
  const at = clock();
  const store = new InMemoryLudoStore(),
    economyStore = new InMemoryLudoEconomyStore();
  const g = await tableGame(store);
  await lastMove(store, g.matchId, g.seats[0]);
  const c = (await g.leave(0)).matchState.friendControls;
  await g.act(1, "bot", c?.electorate, 0);
  at(5);
  expect((await advanceMatch(store, "debug", g.matchId, { economyStore })).subjectKind).toBe("bot");
  expect((await g.read()).status).toBe("finished");
  expect(await g.table()).toMatchObject({ games: 1, members: [{ wins: 0 }, { wins: 0 }] });
  for (const who of g.seats) {
    expect(await economyStore.getProgression("debug", who)).toBeNull();
    expect(await economyStore.listWalletTransactions("debug", who, "coins")).toEqual([]);
  }
});

it("keeps a vote while a bot fills one of two absences without changing voters", async () => {
  const game = await tableGame(new InMemoryLudoStore(), 4);
  await game.leave(2);
  const revision = (await game.leave(3)).matchState.friendControls?.electorate;
  await game.act(0, "end", revision);
  await game.act(1, "bot", revision, 3);
  expect((await game.read()).friendControls).toMatchObject({ away: [2], bots: [3], votes: [0] });
  await game.act(1, "end", revision);
  expect((await game.read()).status).toBe("abandoned");
});
it("an off-turn bot return never cancels another player's challenge", async () => {
  const at = clock();
  const game = await tableGame(new InMemoryLudoStore(), 3);
  await game.act(1, "bot", (await game.leave(2)).matchState.friendControls?.electorate, 2);
  for (const t of [30, 60, 90]) {
    at(t);
    await game.act(0, "check");
    await game.act(1, "check");
  }
  await game.act(1, "ask", (await game.read()).friendControls?.revision);
  const before = await game.read();
  at(95);
  await game.back(2);
  const after = await game.read();
  expect(after.updatedAt).toBe(before.updatedAt);
  expect(after.friendControls?.answer_by).toBe(Date.now() + 25000);
});

for (const count of [3, 4]) {
  it(`excludes a placed winner from absence and votes in a ${count}-player game`, async () => {
    const store = new InMemoryLudoStore();
    const game = await placedGame(store, count);
    const state = await game.read();
    expect(state.winnerOrder).toEqual([0]);
    expect(state.currentPlayerIndex).not.toBe(0);
    expect(state.friendControls?.away).toEqual([]);
    const revision = (await game.leave(1)).matchState.friendControls?.electorate;
    await expect(game.act(0, "end", revision)).rejects.toThrow();
    await expect(game.act(2, "bot", revision, 0)).rejects.toThrow();
    await game.act(2, "end", revision);
    if (count === 4) {
      expect((await game.read()).status).toBe("active");
      await game.act(3, "end", revision);
    }
    expect(await game.table()).toMatchObject({ games: 0, matchId: null });
  });
}
