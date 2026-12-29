import { expect, it } from "vitest";
import { listActiveMatches } from "./active-matches";
import { ludoDeadlineKey } from "./deadlines";
import { ScriptedDiceSource } from "./dice";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { tableGame } from "./friend-test-support";
import { createLudoMatchAdapter } from "./match-adapter";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, getMatchState, joinMatch, processCommand } from "./service";
import { advanceMatch } from "./sweep";
import { computeTurnDeadline } from "./timeout";
import { parseLudoCommand } from "./validation";
import { toWireMatchState } from "./wire";

const env = "debug";
async function game(seats = 2) {
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  const {
    matchState: { matchId },
  } = await createMatch(
    store,
    env,
    { subject: "a", mode: "classic", seats, idempotencyKey: "create" },
    "matchmaking",
  );
  await joinMatch(store, env, { subject: "b", matchId, idempotencyKey: "join" });
  if (seats === 3) await joinMatch(store, env, { subject: "c", matchId, idempotencyKey: "third" });
  const roll = (who: string, key: string, value = 1) =>
    processCommand(
      store,
      env,
      who,
      { type: "roll_dice", matchId, idempotencyKey: key },
      { diceSource: new ScriptedDiceSource([value]) },
    );
  const miss = async () => {
    await store.transact(env, async (s) => {
      s.matches[0].turnDeadlineAt = new Date(0).toISOString();
    });
    await advanceMatch(store, env, matchId);
  };
  const absent = async (prefix: string) => {
    for (let i = 0; i < 3; i++) {
      await miss();
      await roll("b", prefix + i);
      if (seats === 3) await roll("c", `c${prefix}${i}`);
    }
  };
  await absent("first");
  const owner = () => store.read(env, async (s) => s.players[0]);
  expect((await owner()).isBot).toBe(true);
  const finish = () =>
    processCommand(
      store,
      env,
      "b",
      { type: "surrender", matchId, idempotencyKey: "end" },
      { economyStore },
    );
  return { store, matchId, economyStore, roll, owner, finish, absent };
}

it("a legal roll after takeover stops the bot from moving the owner's token", async () => {
  const { store, matchId, roll } = await game();
  await roll("a", "back", 6);
  const result = await advanceMatch(
    store,
    env,
    matchId,
    {},
    new Date(Date.now() + 4000).toISOString(),
  );
  expect(result.applied).toBe(false);
});

it("pays a returning owner a normal free win", async () => {
  const { roll, finish, economyStore } = await game();
  await roll("a", "back");
  await finish();
  expect(await economyStore.getBalance(env, "a", "coins")).toBeGreaterThan(0);
});

it("only the owner's private poll offers return, never a poll or broadcast alone", async () => {
  const { store, matchId, owner } = await game();
  const { matchState } = await getMatchState(store, env, "a", matchId);
  expect(toWireMatchState(matchState, "a").can_reclaim_seat).toBe(true);
  for (const viewer of ["b", null])
    expect(toWireMatchState(matchState, viewer)).not.toHaveProperty("can_reclaim_seat");
  expect((await listActiveMatches(store, env, "a"))[0].yourSeat).toBe(0);
  await expect(reclaim(store, matchId, "b")).rejects.toThrow("not available");
  await expect(reclaim(store, matchId, "stranger")).rejects.toThrow("does not control");
  expect((await owner()).isBot).toBe(true);
});

function reclaim(
  store: InMemoryLudoStore,
  matchId: string,
  subject = "a",
  idempotencyKey = "take-seat",
) {
  return processCommand(store, env, subject, { type: "reclaim_seat", matchId, idempotencyKey });
}

it("replaces the scheduled bot step and resets only once, even through another absence", async () => {
  const { store, matchId, owner, absent } = await game();
  const key = ludoDeadlineKey(env, "match", matchId);
  const old = await store.deadlines.find(key);
  if (!old) throw Error("No bot deadline");
  const before = await owner();
  const [first, again] = await Promise.all([reclaim(store, matchId), reclaim(store, matchId)]);
  expect(again.idempotent).toBe(true);
  expect(again.matchState).toEqual(first.matchState);
  expect(await owner()).toMatchObject({
    isBot: false,
    missCount: 0,
    persona: before.persona,
    botDifficulty: null,
  });
  expect(first.matchState.deadlineAt).toBe(computeTurnDeadline(first.matchState.updatedAt));
  const next = await store.deadlines.find(key);
  expect(next).toMatchObject({ version: old.version + 1, dueAt: first.matchState.deadlineAt });
  const relay = createLudoMatchAdapter({ store, dependencies: {} });
  expect((await relay.advance(key, old.dueAt)).next).toEqual(next);
  await expect(reclaim(store, matchId, "b")).rejects.toThrow();
  await absent("again");
  expect((await owner()).isBot).toBe(true);
  expect((await reclaim(store, matchId)).idempotent).toBe(true);
  expect((await owner()).isBot).toBe(true);
  await reclaim(store, matchId, "a", "second-return");
  expect((await owner()).isBot).toBe(false);
});

it("a sweep that wins the race keeps its roll and the next player's clock", async () => {
  const { store, matchId, owner } = await game();
  const now = new Date(Date.now() + 4000).toISOString();
  const [step, back] = await Promise.all([
    advanceMatch(store, env, matchId, { diceSource: new ScriptedDiceSource([1]) }, now),
    reclaim(store, matchId),
  ]);
  expect(step.applied).toBe(true);
  expect(back.matchState.currentPlayerIndex).toBe(1);
  expect(back.matchState.deadlineAt).toBe(computeTurnDeadline(now));
  expect((await owner()).isBot).toBe(false);
});

it("a finish beats a late return and never pays a bot win", async () => {
  const { store, matchId, finish, owner, economyStore } = await game();
  const [end, back] = await Promise.allSettled([finish(), reclaim(store, matchId)]);
  expect(end.status).toBe("fulfilled");
  expect(back.status).toBe("rejected");
  expect((await owner()).isBot).toBe(true);
  expect(await economyStore.getBalance(env, "a", "coins")).toBe(0);
});

it("a rejected move leaves control alone and a legal move takes it back", async () => {
  const { store, matchId, owner, roll } = await game();
  await roll("a", "six", 6);
  await store.transact(env, async (s) => {
    s.players[0].isBot = true;
  });
  const move = (tokenId: number) =>
    processCommand(store, env, "a", {
      type: "move_token",
      matchId,
      tokenId,
      idempotencyKey: "move",
    });
  await expect(move(9)).rejects.toThrow();
  expect((await owner()).isBot).toBe(true);
  await move(0);
  expect((await owner()).isBot).toBe(false);
});

it.each([
  "room",
  "direct",
  "staked",
  "server",
  "surrender",
] as const)("excludes %s seats even if flagged for autoplay", async (kind) => {
  const { store, matchId } = await game(kind === "surrender" ? 3 : 2);
  await store.transact(env, async (s) => {
    if (kind === "room" || kind === "direct") s.matches[0].matchOrigin = kind;
    if (kind === "staked") s.commands[0].resultSummary = { coinTier: "bronze" };
    if (kind === "server") s.players[0].subject = "bot:seat";
  });
  if (kind === "surrender") {
    await processCommand(store, env, "a", { type: "surrender", matchId, idempotencyKey: "quit" });
    expect(store.snapshot(env).matches[0].status).toBe("active");
  }
  const subject = kind === "server" ? "bot:seat" : "a";
  await expect(reclaim(store, matchId, subject)).rejects.toThrow();
  expect(
    (await getMatchState(store, env, subject, matchId)).matchState.reclaimableSeat,
  ).toBeUndefined();
});

it("ignores an attempted seat selection and credits an explicit return just once", async () => {
  const { store, matchId, finish, economyStore } = await game();
  const parsed = parseLudoCommand({
    type: "reclaim_seat",
    match_id: matchId,
    seat: 0,
    idempotency_key: "reclaim-owner-1",
  });
  if (!parsed.ok) throw Error("reclaim rejected");
  await expect(processCommand(store, env, "b", parsed.value)).rejects.toThrow();
  await processCommand(store, env, "a", parsed.value);
  await finish();
  await finish();
  expect(await economyStore.listWalletTransactions(env, "a", "coins")).toHaveLength(1);
});

it("a stale sweep cannot play a seat reclaimed in the same instant", async () => {
  const { store, matchId } = await game();
  const [back, step] = await Promise.all([
    reclaim(store, matchId),
    advanceMatch(store, env, matchId, {}, new Date(Date.now() + 4000).toISOString()),
  ]);
  expect(step.applied).toBe(false);
  expect(back.matchState.currentPlayerIndex).toBe(0);
});

it.each([
  "room",
  "direct",
] as const)("a %s forfeit stays final even when the turn cycles back", async (origin) => {
  const store = new InMemoryLudoStore();
  const {
    matchState: { matchId },
  } = await createMatch(
    store,
    env,
    { subject: "a", mode: "classic", seats: 3, idempotencyKey: "create" },
    origin,
  );
  for (const subject of ["b", "c"])
    await joinMatch(store, env, { subject, matchId, idempotencyKey: subject });
  const roll = (who: string, key: string) =>
    processCommand(
      store,
      env,
      who,
      { type: "roll_dice", matchId, idempotencyKey: key },
      { diceSource: new ScriptedDiceSource([1]) },
    );
  for (let i = 0; i < 3; i++) {
    await store.transact(env, async (s) => {
      s.matches[0].turnDeadlineAt = new Date(0).toISOString();
    });
    await advanceMatch(store, env, matchId);
    await roll("b", `b${i}`);
    await roll("c", `c${i}`);
  }
  await expect(reclaim(store, matchId)).rejects.toThrow();
  await expect(roll("a", "try-again")).rejects.toThrow();
  expect(store.snapshot(env).players[0].missCount).toBe(3);
});

it("restores table pieces on legal play and preserves another player's pause on explicit return", async () => {
  const store = new InMemoryLudoStore();
  const g = await tableGame(store, 3);
  await g.roll(0, 6);
  await g.act(1, "bot", (await g.leave(0)).matchState.friendControls?.electorate, 0);
  await g.leave(2);
  await g.back(0);
  expect((await g.read()).friendControls).toMatchObject({ away: [2], bots: [] });
  await g.back(2);
  await g.act(1, "bot", (await g.leave(0)).matchState.friendControls?.electorate, 0);
  const { matchState } = await processCommand(store, "debug", g.seats[0], {
    matchId: g.matchId,
    type: "move_token",
    tokenId: 0,
    idempotencyKey: "return",
  });
  expect(matchState.players[0].tokens[0].pathPosition).toBe(0);
  expect(matchState.deadlineAt).toBeNull();
  expect(await store.read("debug", async (s) => s.players.find((p) => p.seat === 0))).toMatchObject(
    { isBot: false, missCount: 0, botDifficulty: null, subject: g.seats[0] },
  );
});
