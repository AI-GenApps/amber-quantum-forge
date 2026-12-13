import { defaultSave } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { KIND_KEY, NAME_KEY } from "../../src/online/account";
import { MockBackend, MockIdentity } from "./backend";
import { makeRig, restartRig, savedProgress } from "./fixtures";

describe("turning online on", () => {
  it("is off until the player asks: no sign-in, no kind", async () => {
    const rig = await makeRig();
    expect(rig.online.configured).toBe(true);
    expect(rig.online.enabled()).toBe(false);
    await rig.online.start();
    expect(rig.backend.calls).toEqual([]);
  });

  it("creates a guest account with a generated display name", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    const state = rig.online.account.state.get();
    expect(state.phase).toBe("idle");
    expect(state.kind).toBe("guest");
    expect(state.displayName).toMatch(/^Player\d+$/);
    expect(rig.online.enabled()).toBe(true);
    expect(await rig.storage.get(KIND_KEY)).toBe("guest");
  });

  it("stays off and says why when the network is down", async () => {
    const rig = await makeRig();
    rig.backend.down = true;
    await rig.online.account.enable();
    const state = rig.online.account.state.get();
    expect(state.phase).toBe("failed");
    expect(state.errorCode).not.toBeNull();
    expect(rig.online.enabled()).toBe(false);
    rig.backend.down = false;
    await rig.online.account.enable();
    expect(rig.online.enabled()).toBe(true);
  });

  it("is still on after a restart, with the stored name and no network needed", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    const again = await restartRig(rig);
    again.backend.down = true;
    await again.online.start();
    expect(again.online.enabled()).toBe(true);
    expect(again.online.account.state.get().displayName).toBe(await again.storage.get(NAME_KEY));
  });

  it("changes the display name through the API", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    await rig.online.setDisplayName("  Card Shark ");
    expect(rig.online.account.state.get().displayName).toBe("Card Shark");
    await expect(rig.online.setDisplayName("no")).resolves.toBeDefined();
    await expect(rig.online.setDisplayName("bad name!")).rejects.toMatchObject({
      code: "solitaire_invalid_display_name",
    });
  });
});

describe("linking Apple and Google", () => {
  it("keeps the same uid when a guest links Apple, then lists the login", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    const uid = rig.online.auth.uid();
    await rig.online.account.save("apple");
    const state = rig.online.account.state.get();
    expect(state.phase).toBe("idle");
    expect(state.kind).toBe("apple");
    expect(state.providers).toEqual(["apple"]);
    expect(rig.online.auth.uid()).toBe(uid);
    expect(rig.identity.uid).toBe("uid-1");
  });

  it("lets a saved Apple account add Google on the same uid", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    await rig.online.account.save("apple");
    await rig.online.account.addLogin("google");
    expect(rig.online.account.state.get().providers).toEqual(["apple", "google"]);
    expect(rig.online.auth.uid()).toBe("uid-1");
  });

  it("does nothing when the player cancels the sheet", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    rig.identity.cancel = true;
    await rig.online.account.save("google");
    expect(rig.online.account.state.get()).toMatchObject({ phase: "idle", kind: "guest" });
  });

  it("offers to switch when the credential already belongs to another account", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    rig.identity.conflictWith = { uid: "uid-saved", provider: "google.com" };
    await rig.online.account.save("google");
    expect(rig.online.account.state.get().phase).toBe("conflict");
    expect(rig.online.auth.uid()).toBe("uid-1");
    await rig.online.account.switchToSaved();
    expect(rig.online.account.state.get()).toMatchObject({ phase: "idle", kind: "google" });
    expect(rig.online.auth.uid()).toBe("uid-saved");
  });

  it("stays a guest when the player declines the switch", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    rig.identity.conflictWith = { uid: "uid-saved", provider: "apple.com" };
    await rig.online.account.save("apple");
    rig.online.account.keepGuest();
    expect(rig.online.account.state.get()).toMatchObject({ phase: "idle", kind: "guest" });
    expect(rig.online.auth.uid()).toBe("uid-1");
  });

  it("never merges: adding a login of another account ends in `taken`", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    await rig.online.account.save("apple");
    rig.identity.conflictWith = { uid: "uid-other", provider: "google.com" };
    await rig.online.account.addLogin("google");
    expect(rig.online.account.state.get().phase).toBe("taken");
    expect(rig.online.auth.uid()).toBe("uid-1");
    rig.online.account.dismissTaken();
    expect(rig.online.account.state.get().phase).toBe("idle");
  });

  it("signs a fresh install in to a saved account", async () => {
    const backend = new MockBackend();
    const rig = await makeRig({ backend, identity: new MockIdentity(backend, "uid-saved") });
    await rig.online.account.signIn("apple");
    expect(rig.online.account.state.get()).toMatchObject({ phase: "idle", kind: "apple" });
    expect(rig.online.auth.uid()).toBe("uid-saved");
  });

  it("hides provider sign-in when only guests exist (no linker)", async () => {
    const rig = await makeRig({ noLinker: true });
    expect(rig.online.account.canSignIn).toBe(false);
  });
});

describe("sign out and delete", () => {
  it("signs out of a saved account, keeping the games on the device", async () => {
    const save = savedProgress(3, 2);
    const rig = await makeRig({ save });
    await rig.online.account.enable();
    await rig.online.account.save("apple");
    await rig.online.account.signOut();
    const state = rig.online.account.state.get();
    expect(state).toMatchObject({ phase: "idle", kind: null, providers: [], displayName: null });
    expect(rig.online.auth.uid()).toBeNull();
    expect(rig.identity.signedOut).toHaveLength(1);
    expect(rig.profile.get().stats).toEqual(save.stats);
    expect(rig.online.enabled()).toBe(false);
    expect(await rig.storage.get(KIND_KEY)).toBeNull();
  });

  it("deletes the account on the server, clears local online state and keeps the offline progress", async () => {
    const save = savedProgress(4, 3);
    const rig = await makeRig({ save });
    await rig.online.account.enable();
    await rig.online.sync.sync("manual");
    expect(rig.backend.saves.has("uid-1")).toBe(true);
    await rig.online.account.deleteAccount();
    const call = rig.backend.calls.find((entry) => entry.method === "DELETE");
    expect(call?.path).toBe("/api/games/solitaire/account");
    expect(rig.backend.saves.has("uid-1")).toBe(false);
    expect(rig.online.account.state.get()).toMatchObject({ phase: "idle", kind: null });
    expect(rig.online.auth.uid()).toBeNull();
    expect(rig.online.enabled()).toBe(false);
    expect(rig.profile.get().stats).toEqual(save.stats);
    expect(await rig.storage.get("solitaire.online.sync")).toBeNull();
    // The next time online is turned on, it is a fresh guest.
    rig.identity.uid = "uid-2";
    await rig.online.account.enable();
    expect(rig.online.auth.uid()).toBe("uid-2");
  });

  it("reports a failed deletion and keeps the account so the player can retry", async () => {
    const rig = await makeRig();
    await rig.online.account.enable();
    rig.backend.failNext = 503;
    await rig.online.account.deleteAccount();
    expect(rig.online.account.state.get().phase).toBe("failed");
    expect(rig.online.enabled()).toBe(true);
    await rig.online.account.deleteAccount();
    expect(rig.online.enabled()).toBe(false);
  });

  it("treats an offline deletion as failed, not as done", async () => {
    const rig = await makeRig({ save: { ...defaultSave() } });
    await rig.online.account.enable();
    rig.backend.down = true;
    await rig.online.account.deleteAccount();
    expect(rig.online.account.state.get().phase).toBe("failed");
    expect(rig.online.enabled()).toBe(true);
  });
});
