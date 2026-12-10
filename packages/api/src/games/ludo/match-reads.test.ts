import { describe, expect, it, vi } from "vitest";
import { settleCoinStakeMatchOnce } from "./coin-stake";
import type { LudoEnvironment } from "./contracts";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { loadRecentEvents } from "./match-view";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, getMatchState, getMatchView, joinMatch, processCommand } from "./service";
import type { LudoMatchRow, LudoPlayerRow, LudoState } from "./store";
import { emptyLudoState, LudoStorageError, ludoMatchScope } from "./store";
import { lazyUpdateMayBeDue } from "./sweep";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

const ENVIRONMENT: LudoEnvironment = "debug";

async function activeMatch(store: InMemoryLudoStore, key = "m") {
  const created = await createMatch(
    store,
    ENVIRONMENT,
    { subject: "alice", mode: "classic", seats: 2, idempotencyKey: `create-${key}` },
    "direct",
  );
  const matchId = created.matchState.matchId;
  await joinMatch(store, ENVIRONMENT, { subject: "bob", matchId, idempotencyKey: `join-${key}` });
  return matchId;
}

async function setDeadline(store: InMemoryLudoStore, matchId: string, deadline: string) {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matches.find((m) => m.matchId === matchId);
    if (row) row.turnDeadlineAt = deadline;
  });
}

describe("match polls (read-only fast path)", () => {
  it("serves a poll with nothing due from one read, without a write transaction", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store);
    await processCommand(store, ENVIRONMENT, "alice", {
      type: "roll_dice",
      matchId,
      idempotencyKey: "roll-1",
    });
    const transact = vi.spyOn(store, "transact");
    const read = vi.spyOn(store, "read");

    const { matchView } = await getMatchView(store, ENVIRONMENT, "bob", matchId);

    expect(transact).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(matchView.recentEvents).toEqual(await loadRecentEvents(store, ENVIRONMENT, matchId));
    expect(matchView.recentEvents.map((e) => e.type)).toContain("dice_rolled");
  });

  it("takes the transactional path when a timeout is due, and applies it", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store);
    await setDeadline(store, matchId, new Date(Date.now() - 1_000).toISOString());
    const transact = vi.spyOn(store, "transact");

    const { matchState } = await getMatchState(store, ENVIRONMENT, "bob", matchId);

    expect(transact).toHaveBeenCalledTimes(1);
    expect(matchState.currentPlayerIndex).toBe(1);
    const events = store.snapshot(ENVIRONMENT).events.filter((e) => e.matchId === matchId);
    expect(events.map((e) => e.eventType)).toEqual(["turn_timed_out"]);
  });

  it("still rejects an unseated caller and an unknown match on the fast path", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store);
    await expect(getMatchState(store, ENVIRONMENT, "mallory", matchId)).rejects.toMatchObject({
      status: 403,
    });
    await expect(getMatchState(store, ENVIRONMENT, "bob", "missing")).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe("lazyUpdateMayBeDue", () => {
  const now = "2026-01-01T00:01:00.000Z";
  const row = (overrides: Partial<LudoMatchRow> = {}): LudoMatchRow => ({
    matchId: "m1",
    environment: ENVIRONMENT,
    mode: "classic",
    status: "active",
    seatCount: 2,
    rulesVersion: "ludo.v1",
    currentTurnSeat: 0,
    phase: "awaiting_roll",
    sixStreak: 0,
    turnDeadlineAt: "2026-01-01T00:01:30.000Z",
    revision: 1,
    matchOrigin: "direct",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:59.900Z",
    ...overrides,
  });
  const player = (seat: number, overrides: Partial<LudoPlayerRow> = {}): LudoPlayerRow => ({
    matchId: "m1",
    environment: ENVIRONMENT,
    seat,
    subject: `s${seat}`,
    isBot: false,
    botDifficulty: null,
    displayNameCache: null,
    connectedAt: null,
    missCount: 0,
    ...overrides,
  });
  const state: LudoState = emptyLudoState();

  it("is false for a human turn before its deadline and for a finished match", () => {
    expect(lazyUpdateMayBeDue(state, row(), [player(0), player(1)], now)).toBe(false);
    expect(
      lazyUpdateMayBeDue(
        state,
        row({ status: "finished", turnDeadlineAt: "2026-01-01T00:00:00.000Z" }),
        [player(0), player(1)],
        now,
      ),
    ).toBe(false);
  });

  it("is true once a human turn's deadline has passed", () => {
    expect(
      lazyUpdateMayBeDue(state, row({ turnDeadlineAt: now }), [player(0), player(1)], now),
    ).toBe(true);
  });

  it("is true for a bot's turn only once its think delay has elapsed", () => {
    const players = [player(0, { isBot: true, subject: "bot:x" }), player(1)];
    expect(lazyUpdateMayBeDue(state, row(), players, now)).toBe(false);
    expect(
      lazyUpdateMayBeDue(state, row({ updatedAt: "2026-01-01T00:00:50.000Z" }), players, now),
    ).toBe(true);
  });

  it("is true on a coin table holding a forfeited seat", () => {
    const coinState: LudoState = {
      ...emptyLudoState(),
      commands: [
        {
          matchId: "m1",
          environment: ENVIRONMENT,
          idempotencyKey: "create",
          commandType: "create_match",
          resultSummary: { matchId: "m1", coinTier: "low" },
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    };
    const players = [player(0, { missCount: LUDO_FORFEIT_MISS_THRESHOLD }), player(1)];
    expect(lazyUpdateMayBeDue(coinState, row(), players, now)).toBe(true);
    expect(lazyUpdateMayBeDue(state, row(), players, now)).toBe(false);
  });
});

describe("settleCoinStakeMatchOnce", () => {
  it("settles a finished match once per economy store, then skips repeat polls", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const getEscrow = vi.spyOn(economyStore, "getEscrow");
    const matchState = {
      matchId: "finished-1",
      environment: ENVIRONMENT,
      mode: "classic" as const,
      status: "finished" as const,
      players: [],
      currentPlayerIndex: 0,
      phase: "finished" as const,
      currentRoll: null,
      consecutiveSixes: 0,
      winnerOrder: [],
      deadlineAt: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    await settleCoinStakeMatchOnce(store, ENVIRONMENT, matchState, { economyStore });
    await settleCoinStakeMatchOnce(store, ENVIRONMENT, matchState, { economyStore });
    expect(getEscrow).toHaveBeenCalledTimes(1);

    // A different economy store (another test, another wiring) is not affected.
    const other = new InMemoryLudoEconomyStore();
    const otherGetEscrow = vi.spyOn(other, "getEscrow");
    await settleCoinStakeMatchOnce(store, ENVIRONMENT, matchState, { economyStore: other });
    expect(otherGetEscrow).toHaveBeenCalledTimes(1);
  });

  it("never caches an active match", async () => {
    const store = new InMemoryLudoStore();
    const economyStore = new InMemoryLudoEconomyStore();
    const getEscrow = vi.spyOn(economyStore, "getEscrow");
    const matchId = await activeMatch(store);
    const { matchState } = await getMatchState(store, ENVIRONMENT, "bob", matchId, {
      economyStore,
    });
    expect(matchState.status).toBe("active");
    expect(getEscrow).not.toHaveBeenCalled();
  });
});

describe("InMemoryLudoStore match-rows-only scope", () => {
  it("shows only the scoped match's rows and keeps every other match on commit", async () => {
    const store = new InMemoryLudoStore();
    const first = await activeMatch(store, "a");
    const second = await activeMatch(store, "b");

    await store.transact(
      ENVIRONMENT,
      async (state) => {
        expect(state.matches.map((m) => m.matchId)).toEqual([first]);
        expect(new Set(state.players.map((p) => p.matchId))).toEqual(new Set([first]));
        const row = state.matches[0];
        row.revision += 1;
      },
      ludoMatchScope(first),
    );

    const snapshot = store.snapshot(ENVIRONMENT);
    expect(snapshot.matches.map((m) => m.matchId).sort()).toEqual([first, second].sort());
    expect(snapshot.players.filter((p) => p.matchId === second)).toHaveLength(2);
    expect(snapshot.commands.filter((c) => c.matchId === second)).toHaveLength(2);
  });

  it("loads commands by idempotency key from any match", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, "k");
    const commands = await store.read(ENVIRONMENT, async (state) => state.commands, {
      matchIds: [],
      commandKeys: ["create-k"],
      matchRowsOnly: true,
    });
    expect(commands.map((c) => [c.matchId, c.idempotencyKey])).toEqual([[matchId, "create-k"]]);
  });
});

describe("commands losing a revision race", () => {
  it("re-run against the winner's state instead of failing with a 503", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, "race");
    const realTransact = store.transact.bind(store);
    let conflicts = 1;
    vi.spyOn(store, "transact").mockImplementation(async (environment, operation, scope) => {
      if (conflicts > 0) {
        conflicts -= 1;
        throw new LudoStorageError("modified by another writer", "ludo_match_conflict");
      }
      return realTransact(environment, operation, scope);
    });

    const result = await processCommand(store, ENVIRONMENT, "alice", {
      type: "roll_dice",
      matchId,
      idempotencyKey: "roll-race",
    });

    expect(result.idempotent).toBe(false);
    const events = store.snapshot(ENVIRONMENT).events.filter((e) => e.matchId === matchId);
    expect(events.map((e) => e.eventType)).toContain("dice_rolled");
  });

  it("gives up after a bounded number of conflicts", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, "race-2");
    vi.spyOn(store, "transact").mockRejectedValue(
      new LudoStorageError("modified by another writer", "ludo_match_conflict"),
    );
    await expect(
      processCommand(store, ENVIRONMENT, "alice", {
        type: "roll_dice",
        matchId,
        idempotencyKey: "roll-race-2",
      }),
    ).rejects.toMatchObject({ code: "ludo_match_conflict" });
    expect(store.transact).toHaveBeenCalledTimes(3);
  });
});
