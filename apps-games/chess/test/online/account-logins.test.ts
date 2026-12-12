import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { EMAILS_KEY, KIND_KEY, PROVIDERS_KEY } from "../../src/online/account";
import { exchanges, setup } from "./account-setup";
import { settle } from "./helpers";
import { createWorld } from "./world";

/** A profile saved with Google, with the second login still to add. */
const savedWithGoogle = async () => {
  const t = setup();
  t.world.kind = "google";
  await t.online.loadProfile();
  await settle();
  return t;
};

describe("account: adding the other login", () => {
  it("links to the signed-in user, refreshes the token and the stored logins", async () => {
    const t = await savedWithGoogle();
    expect(t.account.state.get()).toMatchObject({ kind: "google", providers: ["google"] });
    const before = exchanges(t.world);
    t.linker.link.mockImplementationOnce(async () => {
      t.linker.currentProviders.mockResolvedValue(["google", "apple"]);
      t.linker.currentEmails.mockResolvedValue([
        { provider: "google", email: "ann@gmail.com" },
        { provider: "apple", email: "x1@privaterelay.appleid.com" },
      ]);
      return { status: "linked" };
    });
    const pending = t.account.addLogin("apple");
    expect(t.account.state.get()).toMatchObject({ phase: "working", action: "addLogin" });
    await pending;
    expect(t.linker.link).toHaveBeenCalledWith("apple");
    expect(t.world.forced.at(-1)).toBe(true);
    expect(exchanges(t.world)).toBe(before + 1);
    // The kind stays what the server says: whichever provider signed in.
    expect(t.account.state.get()).toMatchObject({
      phase: "idle",
      kind: "google",
      providers: ["google", "apple"],
      emails: [
        { provider: "google", email: "ann@gmail.com" },
        { provider: "apple", email: "x1@privaterelay.appleid.com" },
      ],
    });
    expect(await t.storage.get(PROVIDERS_KEY)).toBe(JSON.stringify(["google", "apple"]));
    expect(await t.storage.get(EMAILS_KEY)).toContain("privaterelay");
    expect(t.world.requests.filter((request) => request.includes("privaterelay"))).toEqual([]);
  });

  it("does nothing when the player closes the sheet", async () => {
    const t = await savedWithGoogle();
    const before = exchanges(t.world);
    t.linker.link.mockResolvedValueOnce({ status: "cancelled" });
    await t.account.addLogin("apple");
    expect(t.account.state.get()).toMatchObject({
      phase: "idle",
      errorCode: null,
      providers: ["google"],
    });
    expect(exchanges(t.world)).toBe(before);
  });

  it("says the login is taken, without switching, merging or touching the session", async () => {
    const t = await savedWithGoogle();
    const before = exchanges(t.world);
    const switchToSaved = vi.fn(async () => undefined);
    t.linker.link.mockResolvedValueOnce({ status: "conflict", switchToSaved });
    await t.account.addLogin("apple");
    expect(t.account.state.get()).toMatchObject({
      phase: "taken",
      provider: "apple",
      kind: "google",
      providers: ["google"],
    });
    await t.account.switchToSaved();
    expect(switchToSaved).not.toHaveBeenCalled();
    expect(exchanges(t.world)).toBe(before);
    expect(t.online.auth.uid()).toBe("u-white");
    t.account.dismissTaken();
    expect(t.account.state.get()).toMatchObject({ phase: "idle", provider: null });
  });

  it("treats a Firebase conflict error the same way", async () => {
    for (const code of [
      "auth/credential-already-in-use",
      "auth/email-already-in-use",
      "auth/account-exists-with-different-credential",
    ]) {
      const t = await savedWithGoogle();
      t.linker.link.mockRejectedValueOnce({ code });
      await t.account.addLogin("apple");
      expect(t.account.state.get()).toMatchObject({ phase: "taken", errorCode: null });
    }
  });

  it("shows other failures with their code", async () => {
    const t = await savedWithGoogle();
    t.linker.link.mockRejectedValueOnce({ code: "auth/network-request-failed" });
    await t.account.addLogin("apple");
    expect(t.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "auth/network-request-failed",
    });
  });
});

describe("account: logins in state and storage", () => {
  it("lists the signed-in provider first, whatever order Firebase gives", async () => {
    const t = setup();
    t.world.kind = "apple";
    t.linker.currentProviders.mockResolvedValue(["google", "apple"]);
    await t.online.loadProfile();
    await settle();
    expect(t.account.state.get().providers).toEqual(["apple", "google"]);
  });

  it("keeps the stored logins when Firebase cannot be read, and hydrates them offline", async () => {
    const t = setup();
    t.world.kind = "google";
    t.linker.currentProviders.mockResolvedValueOnce(["google", "apple"]);
    await t.online.loadProfile();
    await settle();
    t.linker.currentProviders.mockRejectedValueOnce(new Error("offline"));
    await t.online.loadProfile();
    await settle();
    expect(t.account.state.get().providers).toEqual(["google", "apple"]);

    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "apple");
    await storage.set(PROVIDERS_KEY, JSON.stringify(["google", "apple"]));
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    expect(world.online.account.state.get().providers).toEqual(["apple", "google"]);
    expect(world.requests).toEqual([]);
  });

  it("ignores junk in storage, and a guest has no logins", async () => {
    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "google");
    await storage.set(PROVIDERS_KEY, "not json");
    await storage.set(EMAILS_KEY, JSON.stringify([{ provider: "x", email: 1 }]));
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    expect(world.online.account.state.get()).toMatchObject({ providers: ["google"], emails: [] });
    const guest = createMemoryAdapter();
    await guest.set(KIND_KEY, "guest");
    await guest.set(PROVIDERS_KEY, JSON.stringify(["google"]));
    const guestWorld = createWorld(guest, () => 0);
    await guestWorld.online.account.hydrate();
    expect(guestWorld.online.account.state.get().providers).toEqual([]);
  });

  it("clears the logins on sign out and on deletion", async () => {
    for (const leave of ["signOut", "deleteAccount"] as const) {
      const t = setup();
      t.world.kind = "google";
      t.linker.currentProviders.mockResolvedValue(["google", "apple"]);
      await t.online.loadProfile();
      await settle();
      expect(await t.storage.get(PROVIDERS_KEY)).not.toBeNull();
      await t.account[leave]();
      expect(t.account.state.get()).toMatchObject({ providers: [], emails: [] });
      expect(await t.storage.get(PROVIDERS_KEY)).toBeNull();
      expect(await t.storage.get(EMAILS_KEY)).toBeNull();
    }
  });

  it("restoring with Apple on a profile that has both shows both", async () => {
    const t = setup();
    t.linker.signIn.mockImplementationOnce(async () => {
      t.world.uid = "u-saved";
      t.world.kind = "apple";
      t.linker.currentProviders.mockResolvedValue(["google", "apple"]);
      return { status: "signedIn" };
    });
    await t.online.loadProfile();
    await t.account.signIn("apple");
    expect(t.account.state.get()).toMatchObject({ kind: "apple", providers: ["apple", "google"] });
  });
});
