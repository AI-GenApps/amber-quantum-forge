/// Seeds every kind of Ludo row for one player, shared by the account deletion
/// tests (in-memory and PostgreSQL). Not imported by production code.
import type { LudoEnvironment } from "./contracts";
import type { LudoEconomyStore } from "./economy-store";
import { createTicket } from "./matchmaking-service";
import { createRoom, joinRoom } from "./room-service";
import { createMatch, joinMatch } from "./service";
import type { LudoStore } from "./store";

export interface SeededLudoPlayer {
  /** A two-seat match the opponent has joined: live. */
  liveMatchId: string;
  /** A match nobody else has joined, marked finished. */
  finishedMatchId: string;
  /** A room with no match yet (the player owns it alone). */
  openRoomCode: string;
  /** A room whose match started: the opponent shares its record. */
  playedRoomCode: string;
}

export async function seedLudoEconomy(
  economy: LudoEconomyStore,
  environment: LudoEnvironment,
  subject: string,
): Promise<void> {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  await economy.appendLedgerEntry(environment, {
    subject,
    currency: "diamonds",
    delta: 10,
    reason: "iap_purchase",
    idempotencyKey: "seed:diamonds",
    now,
  });
  await economy.grantInventoryItem(environment, {
    subject,
    itemId: "theme_seeded",
    itemType: "board",
    acquiredAt: now,
    acquiredVia: "purchase",
  });
  await economy.setProgression(environment, subject, 250, 2, now);
  await economy.setDailyRewardState(environment, {
    subject,
    streakDay: 3,
    lastClaimDate: today,
    updatedAt: now,
  });
  await economy.claimAdRewardWithCap(environment, {
    subject,
    adTransactionId: `ad-${subject}`,
    rewardType: "coins",
    claimDate: today,
    dailyCap: 5,
    amount: 50,
    now,
  });
  await economy.claimFreePlayWinWithCap(environment, {
    subject,
    matchId: `won-${subject}`,
    claimDate: today,
    dailyCap: 10,
    amount: 50,
    now,
  });
  await economy.recordXpClaimWithCap(
    environment,
    { subject, claimId: "xp-1", xpDelta: 40, claimDate: today, dailyCap: 1000 },
    now,
  );
  await economy.processRevenueCatEvent(environment, {
    eventId: `purchase-${subject}-${environment}`.replaceAll(subject, hashed(subject)),
    eventType: "NON_RENEWING_PURCHASE",
    productId: "diamonds_small",
    subject,
    now,
    ledgerEntries: [],
  });
  await economy.processRevenueCatEvent(environment, {
    eventId: `sync:${subject}:${environment}`,
    eventType: "SYNC_SUBSCRIPTION_ACTIVE",
    productId: "vortex_pass",
    subject,
    now,
    ledgerEntries: [],
    subscription: { productId: "vortex_pass", status: "active", willRenew: true, expiresAt: null },
  });
}

/** A uid-free stand-in: real event ids and client keys do not contain it. */
function hashed(subject: string): string {
  return `p${subject.length}${subject.slice(-4)}`;
}

export async function seedLudoMatches(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  opponent: string,
): Promise<SeededLudoPlayer> {
  // Real clients send random keys, so a seeded key must not contain the uid.
  const key = (name: string) => `${name}-${hashed(subject)}`;
  const live = await createMatch(
    store,
    environment,
    { subject, mode: "classic", seats: 2, idempotencyKey: key("live") },
    "direct",
  );
  const liveMatchId = live.matchState.matchId;
  await joinMatch(store, environment, {
    subject: opponent,
    matchId: liveMatchId,
    idempotencyKey: key("live-join"),
  });

  const finished = await createMatch(
    store,
    environment,
    { subject, mode: "classic", seats: 2, idempotencyKey: key("finished") },
    "direct",
  );
  const finishedMatchId = finished.matchState.matchId;
  await store.transact(environment, async (state) => {
    const row = state.matches.find((match) => match.matchId === finishedMatchId);
    if (row) row.status = "finished";
  });

  const played = await createRoom(store, environment, {
    subject,
    mode: "classic",
    seatTarget: 2,
    idempotencyKey: key("room-played"),
  });
  await joinRoom(store, environment, {
    subject: opponent,
    roomCode: played.room.roomCode,
    idempotencyKey: key("room-join"),
  });
  const open = await createRoom(store, environment, {
    subject,
    mode: "quick",
    seatTarget: 2,
    idempotencyKey: key("room-open"),
  });
  await createTicket(store, environment, {
    subject,
    mode: "classic",
    seatTarget: 4,
    idempotencyKey: key("ticket"),
  });
  return {
    liveMatchId,
    finishedMatchId,
    openRoomCode: open.room.roomCode,
    playedRoomCode: played.room.roomCode,
  };
}
