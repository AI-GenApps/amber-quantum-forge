import { defaultSave, SAVE_VERSION, type SolitaireSave } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { SYNC_KEY } from "../../src/online/sync/engine";
import { saveHash } from "../../src/online/sync/merge";
import type { Rig } from "./fixtures";
import { gameInProgress, makeRig, savedProgress, withGame, withStars } from "./fixtures";

const puts = (rig: Rig) =>
  rig.backend.calls.filter((call) => call.method === "PUT" && call.path.endsWith("/save"));
const cloud = (rig: Rig, uid = "uid-1") => rig.backend.saves.get(uid);
/** The cloud payload as a save (the tests only read it after a write). */
const stored = (rig: Rig, uid = "uid-1"): SolitaireSave =>
  cloud(rig, uid)?.payload as SolitaireSave;

const signedIn = async (options: Parameters<typeof makeRig>[0] = {}): Promise<Rig> => {
  const rig = await makeRig(options);
  await rig.online.account.enable();
  // enabling already starts a background sync; settle it so each test starts from a known point
  await rig.online.sync.sync("manual");
  return rig;
};

describe("cloud save: push and pull", () => {
  it("pushes the first save as revision 1 and then stays quiet", async () => {
    const rig = await signedIn({ save: savedProgress(3, 2) });
    expect(cloud(rig)?.revision).toBe(1);
    expect(puts(rig)[0]?.body).toMatchObject({ baseRevision: 0, schemaVersion: SAVE_VERSION });
    const before = puts(rig).length;
    await rig.online.sync.sync("resume");
    expect(puts(rig)).toHaveLength(before);
    expect(rig.online.sync.state.get()).toMatchObject({ phase: "idle", errorCode: null });
    expect(rig.online.sync.state.get().lastSyncedAt).not.toBeNull();
  });

  it("does not create a cloud save for a device with nothing to keep", async () => {
    const rig = await signedIn();
    expect(puts(rig)).toHaveLength(0);
    expect(cloud(rig)).toBeUndefined();
  });

  it("pushes local changes on top of the revision it last saw", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.profile.update((save) => savedProgress(6, 4, save));
    await rig.online.sync.sync("game");
    expect(cloud(rig)?.revision).toBe(2);
    expect(puts(rig).at(-1)?.body).toMatchObject({ baseRevision: 1 });
    expect(stored(rig).stats).toEqual(rig.profile.get().stats);
  });

  it("brings the cloud copy to a new, empty device", async () => {
    const backend = (await signedIn({ save: savedProgress(5, 4) })).backend;
    const second = await signedIn({ backend, uid: "uid-1" });
    expect(second.profile.get().stats).toEqual(savedProgress(5, 4).stats);
    expect(puts(second)).toHaveLength(1);
  });

  it("fast-forwards a device that did not change when another device wrote", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.backend.seed("uid-1", withStars(savedProgress(9, 7), 3), 2);
    await rig.online.sync.sync("resume");
    expect(rig.profile.get().stats).toEqual(savedProgress(9, 7).stats);
    expect(Object.keys(rig.profile.get().stars)).toHaveLength(1);
    expect(puts(rig)).toHaveLength(1);
  });

  it("merges when both sides changed, then pushes on top of the cloud revision", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.backend.seed("uid-1", withStars(savedProgress(9, 7), 3), 2);
    rig.profile.update((save) => withStars(save, 77));
    await rig.online.sync.sync("resume");
    const merged = rig.profile.get();
    expect(merged.stats).toEqual(savedProgress(9, 7).stats);
    expect(Object.keys(merged.stars)).toHaveLength(2);
    expect(cloud(rig)?.revision).toBe(3);
    expect(saveHash(stored(rig))).toBe(saveHash(merged));
  });
});

describe("cloud save: the 409 contract", () => {
  it("merges the server copy from a 409 and retries on its revision", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.profile.update((save) => withStars(save, 5));
    rig.backend.beforePut = () => rig.backend.seed("uid-1", withStars(savedProgress(8, 6), 9), 2);
    await rig.online.sync.sync("game");
    const bodies = puts(rig).map((call) => (call.body as { baseRevision: number }).baseRevision);
    expect(bodies.slice(-2)).toEqual([1, 2]);
    expect(cloud(rig)?.revision).toBe(3);
    expect(Object.keys(rig.profile.get().stars).sort()).toHaveLength(2);
    expect(rig.profile.get().stats).toEqual(savedProgress(8, 6).stats);
    expect(rig.online.sync.state.get().phase).toBe("idle");
  });

  it("uses a null server on a 409 for an account that was deleted elsewhere", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.profile.update((save) => savedProgress(4, 2, save));
    rig.backend.beforePut = () => rig.backend.saves.delete("uid-1");
    await rig.online.sync.sync("game");
    expect(cloud(rig)?.revision).toBe(1);
    expect(rig.online.sync.state.get().phase).toBe("idle");
  });

  it("keeps changes made while the request was in flight and pushes them next time", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.profile.update((save) => savedProgress(3, 2, save));
    rig.backend.beforePut = () => {
      rig.profile.update((save) => withStars(save, 123));
    };
    await rig.online.sync.sync("game");
    expect(Object.keys(rig.profile.get().stars)).toHaveLength(1);
    expect(Object.keys(stored(rig).stars)).toHaveLength(0);
    await rig.online.sync.sync("game");
    expect(Object.keys(stored(rig).stars)).toHaveLength(1);
  });

  it("serialises overlapping syncs", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.profile.update((save) => savedProgress(5, 5, save));
    await Promise.all([
      rig.online.sync.sync("game"),
      rig.online.sync.sync("resume"),
      rig.online.sync.sync("manual"),
    ]);
    expect(cloud(rig)?.revision).toBe(2);
  });
});

describe("cloud save: games in progress", () => {
  const mine = gameInProgress(0, 6);
  const theirs = gameInProgress(1, 9);

  const conflicted = async (): Promise<Rig> => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.backend.seed("uid-1", withGame(savedProgress(2, 1), "klondike", theirs), 2);
    rig.profile.update((save) => withGame(save, "klondike", mine));
    await rig.online.sync.sync("resume");
    return rig;
  };

  it("asks which unfinished game to keep and writes nothing meanwhile", async () => {
    const rig = await conflicted();
    const state = rig.online.sync.state.get();
    expect(state.phase).toBe("conflict");
    expect(state.conflict).toEqual(["klondike"]);
    expect(cloud(rig)?.revision).toBe(2);
    expect(rig.profile.get().games.klondike?.seed).toBe(mine.seed);
  });

  it("keeps this device's game when asked, and pushes it", async () => {
    const rig = await conflicted();
    await rig.online.sync.resolve("device");
    expect(rig.online.sync.state.get().phase).toBe("idle");
    expect(rig.profile.get().games.klondike?.seed).toBe(mine.seed);
    expect(stored(rig).games.klondike?.seed).toBe(mine.seed);
  });

  it("keeps the cloud game when asked, and still merges the progress", async () => {
    const rig = await conflicted();
    await rig.online.sync.resolve("cloud");
    expect(rig.profile.get().games.klondike?.seed).toBe(theirs.seed);
    expect(rig.online.sync.state.get().phase).toBe("idle");
    expect(cloud(rig)?.revision).toBe(2);
  });

  it("does not resurrect a game that was finished on this device", async () => {
    const rig = await signedIn({ save: withGame(savedProgress(2, 1), "klondike", mine) });
    expect(stored(rig).games.klondike).not.toBeNull();
    rig.profile.update((save) => withGame(savedProgress(3, 2, save), "klondike", null));
    await rig.online.sync.sync("game");
    expect(stored(rig).games.klondike).toBeNull();
    expect(rig.profile.get().games.klondike).toBeNull();
  });
});

describe("cloud save: offline and failures never block play", () => {
  it("leaves the local save alone and reports offline, then catches up", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    const local = savedProgress(6, 3);
    rig.profile.update(() => local);
    rig.backend.down = true;
    await expect(rig.online.sync.sync("game")).resolves.toBeUndefined();
    expect(rig.online.sync.state.get().phase).toBe("offline");
    expect(rig.profile.get()).toBe(local);
    expect(cloud(rig)?.revision).toBe(1);
    rig.backend.down = false;
    await rig.online.sync.sync("resume");
    expect(rig.online.sync.state.get().phase).toBe("idle");
    expect(cloud(rig)?.revision).toBe(2);
  });

  it("survives a server error with the local save intact", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    const local = savedProgress(6, 3);
    rig.profile.update(() => local);
    rig.backend.failNext = 503;
    await rig.online.sync.sync("game");
    expect(rig.online.sync.state.get()).toMatchObject({
      phase: "error",
      errorCode: "solitaire_unavailable",
    });
    expect(rig.profile.get()).toBe(local);
  });

  it("refuses to touch a cloud save from a newer app version", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.backend.saves.set("uid-1", { revision: 4, schemaVersion: SAVE_VERSION + 1, payload: {} });
    rig.profile.update((save) => withStars(save, 8));
    await rig.online.sync.sync("resume");
    expect(rig.online.sync.state.get()).toMatchObject({
      phase: "error",
      errorCode: "app_outdated",
    });
    expect(cloud(rig)?.revision).toBe(4);
  });

  it("does nothing while online features are off", async () => {
    const rig = await makeRig({ save: savedProgress(2, 1) });
    await rig.online.sync.sync("start");
    expect(rig.backend.calls).toEqual([]);
  });

  it("starts quietly offline for a player who turned online on earlier", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    rig.backend.down = true;
    const again = await makeRig({
      backend: rig.backend,
      identity: rig.identity,
      storage: rig.storage,
    });
    await again.online.start();
    expect(again.online.enabled()).toBe(true);
    expect(again.profile.get().stats).toEqual(savedProgress(2, 1).stats);
    expect(again.online.sync.state.get().lastSyncedAt).not.toBeNull();
  });
});

describe("cloud save: accounts and erasing", () => {
  it("merges this device's progress into the saved account it signs in to", async () => {
    const backend = (await signedIn({ save: savedProgress(10, 9), uid: "uid-saved" })).backend;
    const fresh = await makeRig({
      backend,
      save: withStars(savedProgress(2, 1), 4),
      uid: "uid-guest",
    });
    await fresh.online.account.enable();
    fresh.identity.uid = "uid-saved";
    await fresh.online.account.signIn("apple");
    await fresh.online.sync.sync("account");
    expect(fresh.profile.get().stats).toEqual(savedProgress(10, 9).stats);
    expect(Object.keys(fresh.profile.get().stars)).toHaveLength(1);
    expect(backend.saves.get("uid-saved")?.revision).toBeGreaterThanOrEqual(2);
  });

  it("forgets the bookmark on sign out so the next account starts fresh", async () => {
    const rig = await signedIn({ save: savedProgress(2, 1) });
    expect(await rig.storage.get(SYNC_KEY)).not.toBeNull();
    await rig.online.account.signOut();
    expect(await rig.storage.get(SYNC_KEY)).toBeNull();
    expect(rig.online.sync.state.get().lastSyncedAt).toBeNull();
  });

  it("sends an erased save to the cloud too", async () => {
    const rig = await signedIn({ save: savedProgress(4, 3) });
    await rig.profile.reset();
    await rig.online.sync.sync("erase");
    expect(saveHash(stored(rig))).toBe(saveHash(defaultSave()));
  });
});
