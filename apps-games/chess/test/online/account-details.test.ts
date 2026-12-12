import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import {
  EMAIL_KEY,
  EMAILS_KEY,
  KIND_KEY,
  PROVIDERS_KEY,
  USERNAME_KEY,
} from "../../src/online/account";
import { setup } from "./account-setup";
import { settle } from "./helpers";
import { createWorld } from "./world";

describe("account: email and username on the device", () => {
  it("keeps the saved account's email and the username, never sending the email anywhere", async () => {
    const t = setup();
    await t.online.loadProfile();
    // A guest has no email: Firebase is not even asked.
    expect(t.account.state.get()).toMatchObject({ kind: "guest", emails: [], username: "Alice" });
    expect(t.linker.currentEmails).not.toHaveBeenCalled();
    await t.account.save("apple");
    await settle();
    expect(t.account.state.get()).toMatchObject({
      emails: [{ provider: "apple", email: "ann@example.com" }],
      username: "Alice",
    });
    expect(await t.storage.get(EMAILS_KEY)).toBe(
      JSON.stringify([{ provider: "apple", email: "ann@example.com" }]),
    );
    expect(await t.storage.get(USERNAME_KEY)).toBe("Alice");
    expect(t.world.requests.filter((request) => request.includes("ann@"))).toEqual([]);
  });

  it("follows the username after a change", async () => {
    const t = setup();
    await t.online.loadProfile();
    await t.online.setNickname("guest_Maya");
    expect(t.account.state.get().username).toBe("guest_Maya");
    expect(await t.storage.get(USERNAME_KEY)).toBe("guest_Maya");
  });

  it("shows no email when Firebase has none, and keeps the stored one when it cannot be read", async () => {
    const t = setup();
    t.world.kind = "google";
    t.linker.currentEmails.mockResolvedValueOnce([]);
    await t.online.loadProfile();
    await settle();
    expect(t.account.state.get().emails).toEqual([]);
    expect(await t.storage.get(EMAILS_KEY)).toBeNull();
    await t.online.loadProfile();
    await settle();
    expect(t.account.state.get().emails).toEqual([
      { provider: "google", email: "ann@example.com" },
    ]);
    t.linker.currentEmails.mockRejectedValueOnce(new Error("offline"));
    await t.online.loadProfile();
    await settle();
    expect(t.account.state.get().emails).toEqual([
      { provider: "google", email: "ann@example.com" },
    ]);
  });

  it("forgets the email and the username when signing out or deleting", async () => {
    for (const leave of ["signOut", "deleteAccount"] as const) {
      const t = setup();
      t.world.kind = "apple";
      await t.online.loadProfile();
      await settle();
      expect(t.account.state.get().emails).toHaveLength(1);
      await t.account[leave]();
      expect(t.account.state.get()).toMatchObject({
        kind: null,
        providers: [],
        emails: [],
        username: null,
      });
      expect(await t.storage.get(EMAILS_KEY)).toBeNull();
      expect(await t.storage.get(PROVIDERS_KEY)).toBeNull();
      expect(await t.storage.get(USERNAME_KEY)).toBeNull();
    }
  });

  it("hydrates the email and username without a network call, but not a guest's email", async () => {
    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "apple");
    await storage.set(
      EMAILS_KEY,
      JSON.stringify([{ provider: "apple", email: "relay@privaterelay.appleid.com" }]),
    );
    await storage.set(USERNAME_KEY, "Maya_9");
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    expect(world.online.account.state.get()).toMatchObject({
      kind: "apple",
      providers: ["apple"],
      emails: [{ provider: "apple", email: "relay@privaterelay.appleid.com" }],
      username: "Maya_9",
    });
    expect(world.requests).toEqual([]);
    const guestStorage = createMemoryAdapter();
    await guestStorage.set(KIND_KEY, "guest");
    await guestStorage.set(EMAIL_KEY, "stale@example.com");
    const guestWorld = createWorld(guestStorage, () => 0);
    await guestWorld.online.account.hydrate();
    expect(guestWorld.online.account.state.get().emails).toEqual([]);
  });

  it("still reads the single email an older version stored", async () => {
    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "google");
    await storage.set(EMAIL_KEY, "maya@example.com");
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    expect(world.online.account.state.get()).toMatchObject({
      providers: ["google"],
      emails: [{ provider: "google", email: "maya@example.com" }],
    });
  });
});
