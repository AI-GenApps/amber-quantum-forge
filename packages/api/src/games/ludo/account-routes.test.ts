import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { EnvironmentGameTokenVerifier } from "../tokens";
import { InMemoryLudoAccountData } from "./account-data-memory";
import { seedLudoEconomy, seedLudoMatches } from "./account-test-support";
import type { LudoEnvironment } from "./contracts";
import { LUDO_DELETED_SUBJECT_PREFIX, newDeletedLudoSubject } from "./deleted-subject";
import { getEconomyConfig } from "./economy-config";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { grantFreePlayWinReward } from "./free-play-reward";
import { InMemoryMatchViewPublisher } from "./match-view-publisher";
import { InMemoryLudoStore } from "./memory-store";
import { createLudoRoutes } from "./routes";
import type { LudoRouteDependencies } from "./routes-types";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

const firebase = vi.hoisted(() => ({
  getUser: vi.fn(async (_uid: string) => ({ providerData: [] as unknown[] })),
  deleteUser: vi.fn(async (_uid: string) => undefined),
}));
const platform = vi.hoisted(() => ({
  transaction: vi.fn(async (_operation: unknown) => undefined),
}));

vi.mock("../../firebase/admin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../firebase/admin")>()),
  getFirebaseAuth: () => firebase,
}));
// Only the platform half (`removeChessIdentity`) uses `db` here; Ludo's own
// data is in the in-memory stores.
vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  db: platform,
}));

const UID = "firebase-uid-leaving";
const OTHER = "firebase-uid-staying";
const ENVIRONMENTS: LudoEnvironment[] = ["debug", "staging", "production"];

function harness(overrides: Partial<LudoRouteDependencies> = {}) {
  const store = new InMemoryLudoStore();
  const economy = new InMemoryLudoEconomyStore();
  const matchViewPublisher = new InMemoryMatchViewPublisher();
  const eraseMatchView = vi.fn(async (_environment: LudoEnvironment, _matchId: string) => {});
  const eraseMatchAccess = vi.fn(
    async (_environment: LudoEnvironment, _matchId: string, _subject: string) => {},
  );
  const app = new Hono();
  app.route(
    "/games/ludo",
    createLudoRoutes({
      signSessionToken: async () => "unused",
      verifyGameToken: new EnvironmentGameTokenVerifier(),
      store,
      economyStore: economy,
      matchViewPublisher,
      eraseMatchView,
      eraseMatchAccess,
      ...overrides,
    }),
  );
  return { app, store, economy, matchViewPublisher, eraseMatchView, eraseMatchAccess };
}

async function token(uid: string) {
  return signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider: "anonymous",
    admin: false,
  });
}

async function deleteAccount(app: Hono, uid = UID) {
  return app.request("/games/ludo/account", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await token(uid)}` },
  });
}

/** Every row of both stores as text, to look for a uid anywhere in it. */
async function dump(store: InMemoryLudoStore, economy: InMemoryLudoEconomyStore) {
  const states = await Promise.all(
    ENVIRONMENTS.map((environment) => store.read(environment, async (state) => state)),
  );
  return JSON.stringify([states, economy], (_key, value) =>
    value instanceof Map ? [...value.entries()] : value,
  );
}

async function economySnapshot(economy: InMemoryLudoEconomyStore, subject: string) {
  return Promise.all(
    ENVIRONMENTS.map(async (environment) => ({
      coins: await economy.getBalance(environment, subject, "coins"),
      diamonds: await economy.getBalance(environment, subject, "diamonds"),
      inventory: await economy.listInventory(environment, subject),
      progression: await economy.getProgression(environment, subject),
      daily: await economy.getDailyRewardState(environment, subject),
      subscription: await economy.getSubscription(environment, subject),
      transactions: await economy.listWalletTransactions(environment, subject, "coins"),
    })),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  firebase.getUser.mockResolvedValue({ providerData: [] });
});

describe("DELETE /games/ludo/account", () => {
  it("requires a valid API access token", async () => {
    const { app, economy, store } = harness();
    await seedLudoEconomy(economy, "debug", UID);
    for (const headers of [{}, { Authorization: "Bearer nonsense" }] as HeadersInit[]) {
      const response = await app.request("/games/ludo/account", { method: "DELETE", headers });
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({
        error: { code: "ludo_authentication_required" },
      });
    }
    expect(await dump(store, economy)).toContain(UID);
    expect(firebase.deleteUser).not.toHaveBeenCalled();
  });

  it("removes every trace of a guest and deletes the Firebase user", async () => {
    const { app, store, economy, eraseMatchView, matchViewPublisher } = harness();
    for (const environment of ENVIRONMENTS) {
      await seedLudoEconomy(economy, environment, UID);
      await seedLudoEconomy(economy, environment, OTHER);
    }
    const seeded = await seedLudoMatches(store, "staging", UID, OTHER);
    const otherBefore = await economySnapshot(economy, OTHER);
    const publishedBefore = matchViewPublisher.calls.length;

    const response = await deleteAccount(app);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true });
    expect(await dump(store, economy)).not.toContain(UID);
    expect(await economySnapshot(economy, OTHER)).toEqual(otherBefore);
    expect(firebase.deleteUser).toHaveBeenCalledWith(UID);
    expect(platform.transaction).toHaveBeenCalledTimes(1);
    expect(eraseMatchView).toHaveBeenCalledWith("staging", seeded.finishedMatchId);
    expect(eraseMatchView).not.toHaveBeenCalledWith("staging", seeded.liveMatchId);
    const refreshed = matchViewPublisher.calls.slice(publishedBefore);
    expect(refreshed.length).toBeGreaterThan(0);
    expect(JSON.stringify(refreshed)).not.toContain(UID);
  });

  it("anonymises the records other players share instead of removing them", async () => {
    const { app, store } = harness();
    const seeded = await seedLudoMatches(store, "staging", UID, OTHER);
    const before = await store.read("staging", async (state) => state);
    const liveRevision = before.matches.find((m) => m.matchId === seeded.liveMatchId)?.revision;

    await deleteAccount(app);

    const after = await store.read("staging", async (state) => state);
    expect(after.matches).toHaveLength(before.matches.length);
    expect(after.players).toHaveLength(before.players.length);
    expect(after.events).toEqual(before.events);

    const liveSeats = after.players.filter((p) => p.matchId === seeded.liveMatchId);
    const mine = liveSeats.find((p) => p.subject !== OTHER);
    expect(mine?.subject?.startsWith(LUDO_DELETED_SUBJECT_PREFIX)).toBe(true);
    expect(mine?.displayNameCache).toBeNull();
    expect(mine?.missCount).toBe(LUDO_FORFEIT_MISS_THRESHOLD - 1);
    expect(liveSeats.find((p) => p.subject === OTHER)?.missCount).toBe(0);
    const liveMatch = after.matches.find((m) => m.matchId === seeded.liveMatchId);
    expect(liveMatch?.revision).toBe((liveRevision ?? 0) + 1);
    const finishedSeat = after.players.find((p) => p.matchId === seeded.finishedMatchId);
    expect(finishedSeat?.missCount).toBe(0);

    expect(after.rooms.map((r) => r.roomCode)).toEqual([seeded.playedRoomCode]);
    expect(after.matchmakingTickets).toHaveLength(0);
  });

  it("keeps the Firebase user and platform account of an Apple or Google login", async () => {
    firebase.getUser.mockResolvedValue({ providerData: [{ providerId: "apple.com" }] });
    const { app, store, economy } = harness();
    await seedLudoEconomy(economy, "production", UID);

    const response = await deleteAccount(app);

    expect(response.status).toBe(200);
    expect(firebase.deleteUser).not.toHaveBeenCalled();
    expect(platform.transaction).not.toHaveBeenCalled();
    expect(await dump(store, economy)).not.toContain(UID);
  });

  it("is safe to repeat", async () => {
    const { app, store, economy } = harness();
    await seedLudoEconomy(economy, "production", UID);
    await seedLudoMatches(store, "staging", UID, OTHER);

    expect((await deleteAccount(app)).status).toBe(200);
    const once = await dump(store, economy);
    firebase.getUser.mockRejectedValue(
      Object.assign(new Error("gone"), { code: "auth/user-not-found" }),
    );
    firebase.deleteUser.mockRejectedValueOnce(
      Object.assign(new Error("gone"), { code: "auth/user-not-found" }),
    );
    expect((await deleteAccount(app)).status).toBe(200);
    expect(await dump(store, economy)).toBe(once);
  });

  it("reports an incomplete deletion and finishes it on retry", async () => {
    const { app, store, economy } = harness();
    await seedLudoEconomy(economy, "production", UID);
    firebase.deleteUser.mockRejectedValueOnce(new Error("quota"));

    const failed = await deleteAccount(app);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toMatchObject({
      error: { code: "ludo_account_deletion_incomplete" },
    });

    expect((await deleteAccount(app)).status).toBe(200);
    expect(firebase.deleteUser).toHaveBeenCalledTimes(2);
    expect(await dump(store, economy)).not.toContain(UID);
  });

  it("removes the leaving player's access document from live matches only", async () => {
    const { app, store, economy, eraseMatchAccess } = harness();
    await seedLudoEconomy(economy, "staging", UID);
    const seeded = await seedLudoMatches(store, "staging", UID, OTHER);

    expect((await deleteAccount(app)).status).toBe(200);

    expect(eraseMatchAccess).toHaveBeenCalledWith("staging", seeded.liveMatchId, UID);
    // The finished match's whole mirror (access documents included) goes through eraseMatchView.
    expect(eraseMatchAccess).not.toHaveBeenCalledWith("staging", seeded.finishedMatchId, UID);
    expect(eraseMatchAccess.mock.calls.every((call) => call[2] === UID)).toBe(true);
  });

  it("logs, and still completes the deletion, when a live match's access document cannot be removed", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const eraseMatchAccess = vi.fn(async () => {
      throw new Error("firestore down");
    });
    const { app, store, economy } = harness({ eraseMatchAccess });
    await seedLudoEconomy(economy, "staging", UID);
    const seeded = await seedLudoMatches(store, "staging", UID, OTHER);

    expect((await deleteAccount(app)).status).toBe(200);

    expect(await dump(store, economy)).not.toContain(UID);
    expect(firebase.deleteUser).toHaveBeenCalledWith(UID);
    const logged = error.mock.calls.map((call) => String(call[0])).join("\n");
    expect(logged).toContain("ludo_account_access_erase_failed");
    expect(logged).toContain(seeded.liveMatchId);
    error.mockRestore();
  });

  it("deletes nothing when a finished match's mirror cannot be removed", async () => {
    const eraseMatchView = vi.fn(async () => {
      throw new Error("firestore down");
    });
    const { app, store, economy } = harness({ eraseMatchView });
    await seedLudoEconomy(economy, "staging", UID);
    await seedLudoMatches(store, "staging", UID, OTHER);
    const before = await dump(store, economy);

    expect((await deleteAccount(app)).status).toBe(503);
    expect(await dump(store, economy)).toBe(before);
    expect(firebase.deleteUser).not.toHaveBeenCalled();
  });

  it("answers 503, not success, when no eraser can reach the data", async () => {
    const economyStore = {} as InMemoryLudoEconomyStore;
    const { app } = harness({ economyStore });
    expect((await deleteAccount(app)).status).toBe(503);
    expect(firebase.deleteUser).not.toHaveBeenCalled();
  });

  it("never pays a seat whose owner deleted their account", async () => {
    const economy = new InMemoryLudoEconomyStore();
    const winner = newDeletedLudoSubject();
    const matchState = {
      matchId: "match-won-by-a-deleted-player",
      winnerOrder: [0],
      players: [{ seat: 0, subject: winner }],
    } as unknown as Parameters<typeof grantFreePlayWinReward>[2];

    expect(
      await grantFreePlayWinReward(economy, "staging", matchState, new Set(), getEconomyConfig()),
    ).toBeNull();
    expect(await economy.getBalance("staging", winner, "coins")).toBe(0);
  });

  it("uses the injected eraser and identity remover", async () => {
    const removeIdentity = vi.fn(async (_uid: string) => {});
    const store = new InMemoryLudoStore();
    const economy = new InMemoryLudoEconomyStore();
    const accountData = new InMemoryLudoAccountData(store, economy);
    const erase = vi.spyOn(accountData, "erase");
    const { app } = harness({ accountData, removeIdentity });

    expect((await deleteAccount(app)).status).toBe(200);
    expect(erase).toHaveBeenCalledWith(UID, expect.stringMatching(/^deleted:/));
    expect(removeIdentity).toHaveBeenCalledWith(UID);
  });
});
