/**
 * The account deletion SQL against an isolated PostgreSQL database that has the
 * Ludo tables. Skipped unless LUDO_TEST_DATABASE_URL is set (never a shared or
 * remote database), like `drizzle-postgres.test.ts`.
 */
import {
  db,
  eq,
  ludoCommands,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRevenueCatEvents,
  ludoRooms,
} from "@repo/db";
import { describe, expect, it } from "vitest";
import { DrizzleLudoAccountData } from "./account-data-drizzle";
import { seedLudoEconomy, seedLudoMatches } from "./account-test-support";
import { newDeletedLudoSubject } from "./deleted-subject";
import { DrizzleLudoStore } from "./drizzle-store";
import { DrizzleLudoEconomyStore } from "./economy-drizzle-store";

const url = process.env.LUDO_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

suite("Ludo account deletion on PostgreSQL", () => {
  it("deletes the player's rows, anonymises shared ones and leaves others alone", async () => {
    const id = Date.now().toString(36);
    const uid = `fb-leaving-${id}`;
    const other = `fb-staying-${id}`;
    const store = new DrizzleLudoStore();
    const economy = new DrizzleLudoEconomyStore();
    const accountData = new DrizzleLudoAccountData();
    await seedLudoEconomy(economy, "staging", uid);
    await seedLudoEconomy(economy, "production", uid);
    await seedLudoEconomy(economy, "staging", other);
    const seeded = await seedLudoMatches(store, "staging", uid, other);
    const otherBefore = await snapshot(economy, other);
    const revisionBefore = await revisionOf(seeded.liveMatchId);

    const matches = await accountData.matchesOf(uid);
    expect(matches.filter((m) => m.live).map((m) => m.matchId)).toContain(seeded.liveMatchId);
    expect(matches.filter((m) => !m.live).map((m) => m.matchId)).toEqual([seeded.finishedMatchId]);

    const tombstone = newDeletedLudoSubject();
    await accountData.erase(uid, tombstone);
    await accountData.erase(uid, newDeletedLudoSubject());

    for (const environment of ["staging", "production"] as const) {
      expect(await economy.getBalance(environment, uid, "coins")).toBe(0);
      expect(await economy.getBalance(environment, uid, "diamonds")).toBe(0);
      expect(await economy.listWalletTransactions(environment, uid, "coins")).toEqual([]);
      expect(await economy.listInventory(environment, uid)).toEqual([]);
      expect(await economy.getProgression(environment, uid)).toBeNull();
      expect(await economy.getDailyRewardState(environment, uid)).toBeNull();
      expect(await economy.getSubscription(environment, uid)).toBeNull();
      expect(await economy.sumXpClaimed(environment, uid, today())).toBe(0);
      expect(await economy.countAdClaims(environment, uid, "coins", today())).toBe(0);
    }
    expect(await snapshot(economy, other)).toEqual(otherBefore);
    expect(await accountData.matchesOf(uid)).toEqual([]);

    const seats = await db
      .select()
      .from(ludoPlayers)
      .where(eq(ludoPlayers.matchId, seeded.liveMatchId));
    expect(seats.find((seat) => seat.subject === tombstone)?.missCount).toBe(2);
    expect(seats.find((seat) => seat.subject === other)?.missCount).toBe(0);
    expect(await revisionOf(seeded.liveMatchId)).toBe(revisionBefore + 1);

    const rooms = await db.select().from(ludoRooms).where(eq(ludoRooms.ownerSubject, tombstone));
    expect(rooms.map((room) => room.roomCode)).toEqual([seeded.playedRoomCode]);
    expect(await db.select().from(ludoRooms).where(eq(ludoRooms.ownerSubject, uid))).toEqual([]);
    expect(
      await db.select().from(ludoMatchmakingTickets).where(eq(ludoMatchmakingTickets.subject, uid)),
    ).toEqual([]);
    const events = await db.select().from(ludoRevenueCatEvents);
    expect(events.filter((event) => event.eventId.includes(uid))).toEqual([]);
    expect(events.filter((event) => event.subject === tombstone)).toHaveLength(2);
    // Match history itself stays for the opponent.
    expect(
      await db.select().from(ludoCommands).where(eq(ludoCommands.matchId, seeded.liveMatchId)),
    ).toHaveLength(2);
  });
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

async function revisionOf(matchId: string): Promise<number> {
  const [row] = await db.select().from(ludoMatches).where(eq(ludoMatches.matchId, matchId));
  return row?.revision ?? -1;
}

async function snapshot(economy: DrizzleLudoEconomyStore, subject: string) {
  return {
    coins: await economy.getBalance("staging", subject, "coins"),
    diamonds: await economy.getBalance("staging", subject, "diamonds"),
    inventory: await economy.listInventory("staging", subject),
    progression: await economy.getProgression("staging", subject),
    daily: await economy.getDailyRewardState("staging", subject),
    subscription: await economy.getSubscription("staging", subject),
  };
}
