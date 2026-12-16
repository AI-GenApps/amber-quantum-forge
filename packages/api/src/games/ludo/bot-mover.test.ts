import { describe, expect, it } from "vitest";
import { botThinkMs, chooseBotMove, LUDO_BOT_MAX_STEPS_PER_PASS } from "./bot-mover";
import type { LudoEnvironment } from "./contracts";
import { FunctionDiceSource, ScriptedDiceSource } from "./dice";
import {
  createMatchState,
  LUDO_RULESET_CLASSIC,
  type LudoMatchState,
  type LudoToken,
} from "./engine";
import { InMemoryMatchViewPublisher } from "./match-view-publisher";
import { InMemoryLudoStore } from "./memory-store";
import {
  createMatch,
  getMatchState,
  getMatchView,
  joinMatch,
  processCommand,
  sweepTimeouts,
} from "./service";

const ENVIRONMENT: LudoEnvironment = "debug";

let counter = 0;

/** Seat 0 is the human "alice"; `kinds` describes seats 1..n-1. */
async function activeMatch(
  store: InMemoryLudoStore,
  kinds: Array<"bot" | "human">,
): Promise<string> {
  const id = counter++;
  const created = await createMatch(
    store,
    ENVIRONMENT,
    { subject: "alice", mode: "classic", seats: kinds.length + 1, idempotencyKey: `c-${id}` },
    "matchmaking",
  );
  const matchId = created.matchState.matchId;
  for (let i = 0; i < kinds.length; i++) {
    const bot = kinds[i] === "bot";
    await joinMatch(store, ENVIRONMENT, {
      subject: bot ? `bot:${id}-${i}` : `human-${id}-${i}`,
      matchId,
      idempotencyKey: `j-${id}-${i}`,
      bot: bot ? { difficulty: "medium" } : undefined,
    });
  }
  return matchId;
}

/** Pretends the current turn began `ms` ago (deadline untouched). */
async function ageTurn(store: InMemoryLudoStore, matchId: string, ms: number): Promise<string> {
  const startedAt = new Date(Date.now() - ms).toISOString();
  await store.transact(ENVIRONMENT, async (state) => {
    const row = state.matches.find((m) => m.matchId === matchId);
    if (row) row.updatedAt = startedAt;
    return undefined;
  });
  return startedAt;
}

/** Alice (seat 0) rolls a 1 with all tokens in the yard: no legal move, turn passes. */
async function aliceRollsOneAndPasses(store: InMemoryLudoStore, matchId: string) {
  return processCommand(
    store,
    ENVIRONMENT,
    "alice",
    { type: "roll_dice", matchId, idempotencyKey: `alice-roll-${counter++}` },
    { diceSource: new ScriptedDiceSource([1]) },
  );
}

function eventsOf(store: InMemoryLudoStore, matchId: string) {
  return store
    .snapshot(ENVIRONMENT)
    .events.filter((e) => e.matchId === matchId)
    .sort((a, b) => a.sequence - b.sequence);
}

function rowOf(store: InMemoryLudoStore, matchId: string) {
  const row = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
  if (!row) throw new Error(`match ${matchId} not found`);
  return row;
}

function diceEventSeats(store: InMemoryLudoStore, matchId: string): number[] {
  return eventsOf(store, matchId)
    .filter((e) => e.eventType === "dice_rolled")
    .map((e) => (e.payload as { seat: number }).seat);
}

const alwaysOne = () => new FunctionDiceSource(() => 1);

describe("server-side bot mover", () => {
  it("does nothing until the bot's think delay has elapsed", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    const before = eventsOf(store, matchId).length;

    const { matchState } = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
    });
    expect(matchState.currentPlayerIndex).toBe(1);
    expect(eventsOf(store, matchId)).toHaveLength(before);
  });

  it("plays a due bot turn on a plain read, stamps it after the think delay, and hands back to the human", async () => {
    const store = new InMemoryLudoStore();
    const publisher = new InMemoryMatchViewPublisher();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    const startedAt = await ageTurn(store, matchId, 5_000);
    const beforeCount = eventsOf(store, matchId).length;
    const thinkMs = botThinkMs(rowOf(store, matchId), 1);

    const { matchState } = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
      matchViewPublisher: publisher,
    });

    expect(matchState.currentPlayerIndex).toBe(0);
    const newEvents = eventsOf(store, matchId).slice(beforeCount);
    expect(newEvents.map((e) => e.eventType)).toEqual(["dice_rolled", "turn_forfeited"]);
    expect(newEvents[0]?.payload).toMatchObject({ seat: 1, roll: 1 });
    expect(newEvents[0]?.createdAt).toBe(new Date(Date.parse(startedAt) + thinkMs).toISOString());
    // The human's turn began "now", with a full fresh deadline.
    const row = store.snapshot(ENVIRONMENT).matches.find((m) => m.matchId === matchId);
    expect(Date.parse(row?.turnDeadlineAt ?? "")).toBeGreaterThan(Date.now() + 25_000);
    // The read fanned the bot's turn out to the match-view publisher.
    expect(publisher.latestFor(matchId)?.matchState.currentPlayerIndex).toBe(0);
    expect(publisher.latestFor(matchId)?.recentEvents.some((e) => e.type === "dice_rolled")).toBe(
      true,
    );
  });

  it("also advances via the polling /state read and via a human's command", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    await ageTurn(store, matchId, 5_000);
    const view = await getMatchView(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
    });
    expect(view.matchView.matchState.currentPlayerIndex).toBe(0);
    expect(view.matchView.recentEvents.some((e) => e.type === "dice_rolled" && e.seat === 1)).toBe(
      true,
    );

    // A fresh bot turn, then alice's *command* triggers the catch-up first.
    await aliceRollsOneAndPasses(store, matchId);
    await ageTurn(store, matchId, 5_000);
    const result = await processCommand(
      store,
      ENVIRONMENT,
      "alice",
      { type: "roll_dice", matchId, idempotencyKey: "alice-after-bot" },
      { diceSource: alwaysOne() },
    );
    // bot rolled 1 (pass), alice then rolled 1 (pass) -> bot's turn again.
    expect(result.matchState.currentPlayerIndex).toBe(1);
    expect(diceEventSeats(store, matchId)).toEqual([0, 1, 0, 1, 0]);
  });

  it("applies consecutive bot seats back to back with staggered event timestamps", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot", "bot", "bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    const startedAt = await ageTurn(store, matchId, 10_000);
    const beforeCount = eventsOf(store, matchId).length;
    // Each bot step bumps the revision by one and draws its own think delay.
    const first = rowOf(store, matchId);
    const delays = [1, 2, 3].map((seat) =>
      botThinkMs({ matchId, revision: first.revision + seat - 1 }, seat),
    );

    const { matchState } = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
    });

    expect(matchState.currentPlayerIndex).toBe(0);
    const rolls = eventsOf(store, matchId)
      .slice(beforeCount)
      .filter((e) => e.eventType === "dice_rolled");
    expect(rolls.map((e) => (e.payload as { seat: number }).seat)).toEqual([1, 2, 3]);
    expect(rolls.map((e) => Date.parse(e.createdAt) - Date.parse(startedAt))).toEqual([
      delays[0],
      delays[0] + delays[1],
      delays[0] + delays[1] + delays[2],
    ]);
  });

  it("stops at a human seat that follows a bot and never acts for it", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot", "human"]);
    await aliceRollsOneAndPasses(store, matchId);
    await ageTurn(store, matchId, 10_000);

    const { matchState } = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
    });
    // bot (seat 1) played; the human at seat 2 is now to roll and untouched.
    expect(matchState.currentPlayerIndex).toBe(2);
    expect(matchState.phase).toBe("awaiting_roll");
    expect(diceEventSeats(store, matchId)).toEqual([0, 1]);

    // Even a very stale human turn is never played by the server.
    await ageTurn(store, matchId, 20_000);
    const again = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: alwaysOne(),
    });
    expect(again.matchState.currentPlayerIndex).toBe(2);
    expect(diceEventSeats(store, matchId)).toEqual([0, 1]);
    const humanRow = store
      .snapshot(ENVIRONMENT)
      .players.find((p) => p.matchId === matchId && p.seat === 2);
    expect(humanRow?.isBot).toBe(false);
  });

  it("plays a bot's full turn: yard exit on a 6, then the bonus roll moves it forward", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    await ageTurn(store, matchId, 10_000);
    const beforeCount = eventsOf(store, matchId).length;

    // 6 -> enter token 0; bonus roll 1 -> token 0 steps to 1 (only movable token); turn passes.
    const { matchState } = await getMatchState(store, ENVIRONMENT, "alice", matchId, {
      diceSource: new ScriptedDiceSource([6, 1]),
    });

    expect(matchState.currentPlayerIndex).toBe(0);
    const moves = eventsOf(store, matchId)
      .slice(beforeCount)
      .filter((e) => e.eventType === "token_moved")
      .map((e) => e.payload as { seat: number; from: number; to: number });
    expect(moves).toEqual([
      expect.objectContaining({ seat: 1, from: -1, to: 0 }),
      expect.objectContaining({ seat: 1, from: 0, to: 1 }),
    ]);
    expect(matchState.players[1]?.tokens.find((t) => t.id === 0)?.pathPosition).toBe(1);
  });

  it("bounds the catch-up per pass, then resumes on the next read", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot"]);
    // Make seat 0 a bot too so the match is bots all the way down.
    await store.transact(ENVIRONMENT, async (state) => {
      const seat0 = state.players.find((p) => p.matchId === matchId && p.seat === 0);
      if (seat0) seat0.isBot = true;
      return undefined;
    });
    await ageTurn(store, matchId, 60 * 60_000);

    let n = 0;
    const cycling = () => new FunctionDiceSource(() => (n++ % 5) + 1); // never a 6
    await getMatchState(store, ENVIRONMENT, "alice", matchId, { diceSource: cycling() });
    expect(diceEventSeats(store, matchId)).toHaveLength(LUDO_BOT_MAX_STEPS_PER_PASS);

    // Nothing is lost: the next read keeps going.
    await ageTurn(store, matchId, 60 * 60_000);
    await getMatchState(store, ENVIRONMENT, "alice", matchId, { diceSource: cycling() });
    expect(diceEventSeats(store, matchId)).toHaveLength(2 * LUDO_BOT_MAX_STEPS_PER_PASS);
  });

  it("does not charge a missed deadline to a bot whose turn is pending", async () => {
    const store = new InMemoryLudoStore();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    // Deadline long past and turn long started: the bot plays instead of timing out.
    await store.transact(ENVIRONMENT, async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      if (row) {
        row.updatedAt = new Date(Date.now() - 120_000).toISOString();
        row.turnDeadlineAt = new Date(Date.now() - 60_000).toISOString();
      }
      return undefined;
    });
    await getMatchState(store, ENVIRONMENT, "alice", matchId, { diceSource: alwaysOne() });
    const events = eventsOf(store, matchId).map((e) => e.eventType);
    expect(events).not.toContain("turn_timed_out");
    const bot = store
      .snapshot(ENVIRONMENT)
      .players.find((p) => p.matchId === matchId && p.seat === 1);
    expect(bot?.missCount).toBe(0);
  });

  it("is driven by the Cron sweep for matches nobody is polling", async () => {
    const store = new InMemoryLudoStore();
    const publisher = new InMemoryMatchViewPublisher();
    const matchId = await activeMatch(store, ["bot"]);
    await aliceRollsOneAndPasses(store, matchId);
    await ageTurn(store, matchId, 5_000);

    const swept = await sweepTimeouts(store, ENVIRONMENT, undefined, {
      diceSource: alwaysOne(),
      matchViewPublisher: publisher,
    });
    expect(swept).toBe(1);
    expect(diceEventSeats(store, matchId)).toEqual([0, 1]);
    expect(publisher.latestFor(matchId)?.matchState.currentPlayerIndex).toBe(0);
  });
});

describe("chooseBotMove", () => {
  function stateWith(
    tokensBySeat: Array<Array<{ id: number; pathPosition: number }>>,
    roll: number,
  ): LudoMatchState {
    const base = createMatchState({
      ruleset: LUDO_RULESET_CLASSIC,
      subjects: tokensBySeat.map((_, i) => `s${i}`),
    });
    return {
      ...base,
      phase: "awaitingMove",
      currentRoll: roll,
      players: base.players.map((p, seat) => ({
        ...p,
        tokens: tokensBySeat[seat] as LudoToken[],
      })),
    };
  }

  const yard = (id: number) => ({ id, pathPosition: -1 });

  it("prefers a capture over everything else", () => {
    // red (seat 0) token 0 at 6 + 4 -> cell 10; the 2p opponent is yellow (start 26), whose token at path 36 sits on cell (26+36)%52 = 10.
    const state = stateWith(
      [
        [{ id: 0, pathPosition: 6 }, { id: 1, pathPosition: 20 }, yard(2), yard(3)],
        [{ id: 0, pathPosition: 36 }, yard(1), yard(2), yard(3)],
      ],
      4,
    );
    expect(chooseBotMove(state)).toBe(0);
  });

  it("prefers entering from the yard on a 6 over advancing a token", () => {
    const state = stateWith(
      [
        [yard(0), { id: 1, pathPosition: 3 }, yard(2), yard(3)],
        [yard(0), yard(1), yard(2), yard(3)],
      ],
      6,
    );
    expect(chooseBotMove(state)).toBe(0);
  });

  it("otherwise advances the furthest token", () => {
    const state = stateWith(
      [
        [{ id: 0, pathPosition: 5 }, { id: 1, pathPosition: 20 }, yard(2), yard(3)],
        [yard(0), yard(1), yard(2), yard(3)],
      ],
      2,
    );
    expect(chooseBotMove(state)).toBe(1);
  });

  it("prefers a move that lands on a safe cell", () => {
    // token 0: 10 + 3 = 13 (green's start square, safe); token 1: 30 + 3 = 33 (not safe).
    const state = stateWith(
      [
        [{ id: 0, pathPosition: 10 }, { id: 1, pathPosition: 30 }, yard(2), yard(3)],
        [yard(0), yard(1), yard(2), yard(3)],
      ],
      3,
    );
    expect(chooseBotMove(state)).toBe(0);
  });
});
