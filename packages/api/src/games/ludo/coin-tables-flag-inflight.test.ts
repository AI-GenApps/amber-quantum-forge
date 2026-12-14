/// Deploy-time case for the `coinTablesEnabled` flag: a coin-stake match that
/// started (escrow held) while the flag was on must still settle after the
/// flag is switched off — a win pays out and an abandoned match refunds.
/// Turning the flag off only blocks new debits, never an in-flight match's
/// payout. The match is built with an explicit enabled config; everything
/// after uses the default (off) config.
import { describe, expect, it } from "vitest";
import type { LudoMatchState } from "./contracts";
import { FunctionDiceSource } from "./dice";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { LUDO_RULESETS_BY_ID, pathLength } from "./engine";
import { InMemoryLudoStore } from "./memory-store";
import { createMatch, joinMatch, processCommand, sweepTimeouts } from "./service";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

const ENV = "debug" as const;
const ENABLED = { ...getEconomyConfig(), coinTablesEnabled: true };
const LOW = getEconomyConfig().coinTables.low;
const SUBJECTS = ["p0", "p1"] as const;

/** A 2-seat `low` coin match started with the flag on; each player holds
 * exactly one entry fee beforehand, so balances after settlement are the
 * payout itself. */
async function startHeldMatch() {
  const store = new InMemoryLudoStore();
  const economyStore = new InMemoryLudoEconomyStore();
  for (const subject of SUBJECTS) {
    await economyStore.appendLedgerEntry(ENV, {
      subject,
      currency: "coins",
      delta: LOW.entryFee,
      reason: "starter_grant",
      idempotencyKey: `fund:${subject}`,
      now: new Date().toISOString(),
    });
  }
  const created = await createMatch(
    store,
    ENV,
    { subject: "p0", mode: "quick", seats: 2, idempotencyKey: "c", coinTier: "low" },
    "direct",
    { economyStore, economyConfig: ENABLED },
  );
  const matchId = created.matchState.matchId;
  await joinMatch(
    store,
    ENV,
    { subject: "p1", matchId, idempotencyKey: "j" },
    { economyStore, economyConfig: ENABLED },
  );
  expect((await economyStore.getEscrow(ENV, matchId))?.status).toBe("held");
  return { store, economyStore, matchId };
}

function seededRolls(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    return (value % 6) + 1;
  };
}

function pickLegalTokenId(matchState: LudoMatchState): number {
  const roll = matchState.currentRoll;
  if (roll == null) throw new Error("No pending roll");
  const ruleset = LUDO_RULESETS_BY_ID.quick;
  const player = matchState.players[matchState.currentPlayerIndex];
  const moves: number[] = [];
  for (const token of player.tokens) {
    if (token.pathPosition === -1) {
      if (ruleset.requiresYardExitRoll && roll === 6) moves.push(token.id);
      continue;
    }
    if (token.pathPosition >= pathLength(ruleset)) continue;
    if (token.pathPosition + roll <= pathLength(ruleset)) moves.push(token.id);
  }
  moves.sort((a, b) => a - b);
  if (moves[0] === undefined) throw new Error("No legal move");
  return moves[0];
}

describe("coinTablesEnabled flag turned off while a coin match is in flight", () => {
  it("still pays out the winner of a match whose escrow was held while the flag was on", {
    timeout: 60_000,
  }, async () => {
    const { store, economyStore, matchId } = await startHeldMatch();
    const diceSource = new FunctionDiceSource(seededRolls(10));
    let counter = 0;
    let state: LudoMatchState | undefined;
    for (let step = 0; step < 20_000 && state?.phase !== "finished"; step++) {
      const subject = SUBJECTS[state?.currentPlayerIndex ?? 0];
      // Default dependencies: no `economyConfig`, so the flag is off.
      const rolled = await processCommand(
        store,
        ENV,
        subject,
        { type: "roll_dice", matchId, idempotencyKey: `roll-${counter++}` },
        { diceSource, economyStore },
      );
      state = rolled.matchState;
      if (state.phase === "awaiting_move") {
        const moved = await processCommand(
          store,
          ENV,
          subject,
          {
            type: "move_token",
            matchId,
            tokenId: pickLegalTokenId(state),
            idempotencyKey: `move-${counter++}`,
          },
          { diceSource, economyStore },
        );
        state = moved.matchState;
      }
    }
    expect(state?.phase).toBe("finished");

    const pot = LOW.entryFee * 2;
    const winnerShare = pot - Math.round((pot * LOW.rakePercentOfGrossPot) / 100);
    const winner = SUBJECTS[(state as LudoMatchState).winnerOrder[0]];
    const loser = SUBJECTS.find((s) => s !== winner) as string;
    expect(await economyStore.getBalance(ENV, winner, "coins")).toBe(winnerShare);
    expect(await economyStore.getBalance(ENV, loser, "coins")).toBe(0);
    expect((await economyStore.getEscrow(ENV, matchId))?.status).toBe("paid_out");
  });

  it("still refunds every seat of an abandoned match whose escrow was held while the flag was on", async () => {
    const { store, economyStore, matchId } = await startHeldMatch();
    await store.transact(ENV, async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      if (!row) throw new Error("match not found");
      row.turnDeadlineAt = new Date(Date.now() - 60_000).toISOString();
      const players = state.players
        .filter((p) => p.matchId === matchId)
        .sort((a, b) => a.seat - b.seat);
      players[0].missCount = LUDO_FORFEIT_MISS_THRESHOLD - 1;
      players[1].missCount = LUDO_FORFEIT_MISS_THRESHOLD;
      row.currentTurnSeat = players[1].seat;
      return undefined;
    });
    for (const subject of SUBJECTS)
      expect(await economyStore.getBalance(ENV, subject, "coins")).toBe(0);

    expect(await sweepTimeouts(store, ENV, undefined, { economyStore })).toBe(1);

    expect(store.snapshot(ENV).matches.find((m) => m.matchId === matchId)?.status).toBe(
      "abandoned",
    );
    for (const subject of SUBJECTS) {
      expect(await economyStore.getBalance(ENV, subject, "coins")).toBe(LOW.entryFee);
    }
    expect((await economyStore.getEscrow(ENV, matchId))?.status).toBe("refunded");
  });
});
