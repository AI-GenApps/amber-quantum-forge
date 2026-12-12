import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { type AccountLinker, KIND_KEY } from "../../src/online/account";
import { SESSION_KEY } from "../../src/online/net/auth";
import { settle } from "./helpers";
import { createWorld, type World } from "./world";

/** A linker whose Firebase side effects change what the scripted server reports. */
const setup = () => {
  const storage = createMemoryAdapter();
  let world: World | null = null;
  const linker = {
    link: vi.fn<AccountLinker["link"]>(async () => {
      if (world) world.kind = "apple";
      return { status: "linked" } as const;
    }),
    signIn: vi.fn<AccountLinker["signIn"]>(async () => {
      if (world) {
        world.uid = "u-saved";
        world.kind = "google";
      }
      return { status: "signedIn" } as const;
    }),
    signOut: vi.fn<AccountLinker["signOut"]>(async () => undefined),
    currentProvider: vi.fn<AccountLinker["currentProvider"]>(async () => null),
  };
  world = createWorld(storage, () => 0, linker);
  return { storage, linker, world, online: world.online, account: world.online.account };
};

const exchanges = (world: World): number =>
  world.requests.filter((request) => request === "POST /api/auth/exchange").length;

describe("account: guest to linked", () => {
  it("links Apple to the guest, force-refreshes the token and re-exchanges", async () => {
    const t = setup();
    await t.online.loadProfile();
    expect(t.account.state.get().kind).toBe("guest");
    expect(exchanges(t.world)).toBe(1);
    const pending = t.account.save("apple");
    expect(t.account.state.get()).toMatchObject({ phase: "working", action: "link" });
    await pending;
    expect(t.linker.link).toHaveBeenCalledWith("apple");
    expect(t.world.forced).toEqual([false, true]);
    expect(exchanges(t.world)).toBe(2);
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "apple", errorCode: null });
    expect(t.online.profile.get().profile?.account?.kind).toBe("apple");
    // Same uid: linking keeps the rating and the history.
    expect(t.online.auth.uid()).toBe("u-white");
    expect(await t.storage.get(KIND_KEY)).toBe("apple");
  });

  it("does nothing when the player closes the Apple sheet", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.linker.link.mockResolvedValueOnce({ status: "cancelled" });
    await t.account.save("apple");
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "guest", errorCode: null });
    expect(exchanges(t.world)).toBe(1);
  });

  it("shows the error code when linking fails and allows another try", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.linker.link.mockRejectedValueOnce({ code: "auth/network-request-failed" });
    await t.account.save("google");
    expect(t.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "auth/network-request-failed",
    });
    t.account.dismissError();
    expect(t.account.state.get().phase).toBe("idle");
    await t.account.save("google");
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "apple" });
  });

  it("falls back to the Firebase provider while the server still says guest", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.linker.link.mockImplementationOnce(async () => ({ status: "linked" }));
    t.linker.currentProvider.mockResolvedValueOnce("google");
    await t.account.save("google");
    expect(t.account.state.get().kind).toBe("google");
  });

  it("allows one action at a time", async () => {
    const t = setup();
    await t.online.loadProfile();
    const first = t.account.save("apple");
    await t.account.save("google");
    await first;
    expect(t.linker.link).toHaveBeenCalledTimes(1);
  });
});

describe("account: conflict", () => {
  const conflict = (t: ReturnType<typeof setup>) => {
    const switchToSaved = vi.fn(async () => {
      t.world.uid = "u-saved";
      t.world.kind = "apple";
    });
    t.linker.link.mockResolvedValueOnce({ status: "conflict", switchToSaved });
    return switchToSaved;
  };

  it("offers the saved profile and switches to it", async () => {
    const t = setup();
    await t.online.loadProfile();
    const switchToSaved = conflict(t);
    await t.account.save("apple");
    expect(t.account.state.get()).toMatchObject({ phase: "conflict", provider: "apple" });
    expect(exchanges(t.world)).toBe(1);
    await t.account.switchToSaved();
    expect(switchToSaved).toHaveBeenCalledTimes(1);
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "apple" });
    expect(t.online.auth.uid()).toBe("u-saved");
    expect(t.online.profile.get().profile?.uid).toBe("u-saved");
    expect(t.world.forced.at(-1)).toBe(true);
  });

  it("keeps the guest when the player declines", async () => {
    const t = setup();
    await t.online.loadProfile();
    const switchToSaved = conflict(t);
    await t.account.save("apple");
    t.account.keepGuest();
    await t.account.switchToSaved();
    expect(switchToSaved).not.toHaveBeenCalled();
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "guest" });
    expect(t.online.auth.uid()).toBe("u-white");
  });

  it("keeps the offer when switching fails", async () => {
    const t = setup();
    await t.online.loadProfile();
    const switchToSaved = conflict(t);
    switchToSaved.mockRejectedValueOnce({ code: "auth/timeout" });
    await t.account.save("apple");
    await t.account.switchToSaved();
    expect(t.account.state.get()).toMatchObject({ phase: "failed", errorCode: "auth/timeout" });
    await t.account.switchToSaved();
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "apple" });
  });
});

describe("account: restore on a fresh install", () => {
  it("signs in to the saved profile, replacing the guest", async () => {
    const t = setup();
    await t.online.loadProfile();
    await t.account.signIn("google");
    expect(t.linker.signIn).toHaveBeenCalledWith("google");
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "google" });
    expect(t.online.profile.get().profile?.uid).toBe("u-saved");
  });

  it("stays a guest when the sheet is closed", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.linker.signIn.mockResolvedValueOnce({ status: "cancelled" });
    await t.account.signIn("apple");
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: "guest" });
    expect(t.online.auth.uid()).toBe("u-white");
  });
});

describe("account: sign out and delete", () => {
  it("signs out, clears the session and returns to a fresh guest", async () => {
    const t = setup();
    await t.online.loadProfile();
    await t.account.save("apple");
    await t.account.signOut();
    expect(t.linker.signOut).toHaveBeenCalledTimes(1);
    expect(await t.storage.get(SESSION_KEY)).toBeNull();
    expect(t.online.auth.uid()).toBeNull();
    expect(t.online.profile.get()).toMatchObject({ status: "idle", profile: null });
    expect(t.account.state.get().kind).toBeNull();
    // The next online use signs in again.
    t.world.kind = "guest";
    const before = exchanges(t.world);
    await t.online.loadProfile();
    expect(exchanges(t.world)).toBe(before + 1);
    expect(t.account.state.get().kind).toBe("guest");
  });

  it("deletes the profile, then drops the session without another profile call", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.world.requests.length = 0;
    await t.account.deleteAccount();
    expect(t.world.requests).toEqual(["DELETE /api/games/chess/account"]);
    expect(t.linker.signOut).toHaveBeenCalledTimes(1);
    expect(await t.storage.get(SESSION_KEY)).toBeNull();
    expect(t.online.auth.uid()).toBeNull();
    expect(t.online.profile.get().status).toBe("idle");
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: null });
    expect(await t.storage.get(KIND_KEY)).toBeNull();
  });

  it("works for a guest without Apple or Google in this build", async () => {
    const storage = createMemoryAdapter();
    const world = createWorld(storage, () => 0);
    await world.online.loadProfile();
    expect(world.online.account.canSignIn).toBe(false);
    await world.online.account.deleteAccount();
    expect(world.online.account.state.get().phase).toBe("idle");
    expect(world.online.auth.uid()).toBeNull();
  });

  it("treats an account that is already gone as deleted", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.world.deleteStatus = 404;
    await t.account.deleteAccount();
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: null });
    expect(t.online.auth.uid()).toBeNull();
  });

  it("keeps everything and shows the code when the server could not finish, then retries", async () => {
    const t = setup();
    await t.online.loadProfile();
    t.world.deleteStatus = 503;
    await t.account.deleteAccount();
    expect(t.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "chess_account_deletion_incomplete",
    });
    expect(t.linker.signOut).not.toHaveBeenCalled();
    expect(t.online.auth.uid()).toBe("u-white");
    t.world.deleteStatus = 200;
    await t.account.deleteAccount();
    expect(t.account.state.get()).toMatchObject({ phase: "idle", kind: null });
    expect(t.online.auth.uid()).toBeNull();
  });
});

describe("account: remembered kind", () => {
  it("hydrates from storage without any network call", async () => {
    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "google");
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    await settle();
    expect(world.online.account.state.get().kind).toBe("google");
    expect(world.requests).toEqual([]);
  });

  it("ignores a garbage value", async () => {
    const storage = createMemoryAdapter();
    await storage.set(KIND_KEY, "facebook");
    const world = createWorld(storage, () => 0);
    await world.online.account.hydrate();
    expect(world.online.account.state.get().kind).toBeNull();
  });
});
