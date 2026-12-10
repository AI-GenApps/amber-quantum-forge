import { describe, expect, it } from "vitest";
import { findActiveMatchForSubject } from "./active-match";
import type { LudoEnvironment } from "./contracts";
import { ScriptedDiceSource } from "./dice";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, joinMatch, processCommand } from "./service";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

const ENVIRONMENT: LudoEnvironment = "debug";
const PAST_DEADLINE = new Date(Date.now() - 60_000).toISOString();

async function activeTwoSeatMatch(store: InMemoryLudoStore, a: string, b: string, key: string) {
  const created = await createMatch(
    store,
    ENVIRONMENT,
    { subject: a, mode: "classic", seats: 2, idempotencyKey: `${key}-create` },
    "direct",
  );
  const matchId = created.matchState.matchId;
  await joinMatch(store, ENVIRONMENT, { subject: b, matchId, idempotencyKey: `${key}-join` });
  return matchId;
}

async function expireDeadline(store: InMemoryLudoStore, matchId: string) {
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matches.find((m) => m.matchId === matchId);
    if (row) row.turnDeadlineAt = PAST_DEADLINE;
    return undefined;
  });
}

describe("findActiveMatchForSubject", () => {
  it("returns null when the subject has no match at all", async () => {
    const store = new InMemoryLudoStore();
    expect(await findActiveMatchForSubject(store, ENVIRONMENT, "nobody")).toBeNull();
  });

  it("returns the public state of the subject's one active match, for either seat", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeTwoSeatMatch(store, "alice", "bob", "m1");

    const forAlice = await findActiveMatchForSubject(store, ENVIRONMENT, "alice");
    const forBob = await findActiveMatchForSubject(store, ENVIRONMENT, "bob");
    expect(forAlice?.matchId).toBe(matchId);
    expect(forAlice?.status).toBe("active");
    expect(forBob?.matchId).toBe(matchId);
  });

  it("ignores a match still waiting for players", async () => {
    const store = new InMemoryLudoStore();
    await createMatch(
      store,
      ENVIRONMENT,
      { subject: "alice", mode: "classic", seats: 2, idempotencyKey: "waiting" },
      "direct",
    );
    expect(await findActiveMatchForSubject(store, ENVIRONMENT, "alice")).toBeNull();
  });

  it("ignores a finished match, resolving a timed-out forfeit first", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeTwoSeatMatch(store, "alice", "bob", "m1");
    // Alice (seat 0) misses her turn three times in a row; bob's turn is
    // handed straight back with a non-6 roll. The lookup itself applies the
    // lazy timeouts, and once alice forfeits it reports no active match.
    for (let i = 0; i < LUDO_FORFEIT_MISS_THRESHOLD; i += 1) {
      await expireDeadline(store, matchId);
      const found = await findActiveMatchForSubject(store, ENVIRONMENT, "bob");
      if (found === null) break;
      await processCommand(
        store,
        ENVIRONMENT,
        "bob",
        { type: "roll_dice", matchId, idempotencyKey: `bob-roll-${i}` },
        { diceSource: new ScriptedDiceSource([2]) },
      );
    }
    const row = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
    expect(row?.status).toBe("finished");
    expect(await findActiveMatchForSubject(store, ENVIRONMENT, "alice")).toBeNull();
    expect(await findActiveMatchForSubject(store, ENVIRONMENT, "bob")).toBeNull();
  });

  it("returns a still-active match when an older one has finished", async () => {
    const store = new InMemoryLudoStore();
    const finishedId = await activeTwoSeatMatch(store, "alice", "bob", "old");
    await store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === finishedId);
      if (row) row.status = "finished";
      return undefined;
    });
    const activeId = await activeTwoSeatMatch(store, "alice", "carol", "new");
    const found = await findActiveMatchForSubject(store, ENVIRONMENT, "alice");
    expect(found?.matchId).toBe(activeId);
  });

  it("does not leak another subject's active match", async () => {
    const store = new InMemoryLudoStore();
    await activeTwoSeatMatch(store, "alice", "bob", "m1");
    expect(await findActiveMatchForSubject(store, ENVIRONMENT, "mallory")).toBeNull();
  });
});
