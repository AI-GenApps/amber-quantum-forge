import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { onlineKeys } from "../src/keys";
import { createArcadeOnline } from "../src/online";
import { CONFIGURED, GAME, makeOnline, paths, type TestSave } from "./helpers";

const keys = onlineKeys(GAME);
const save = (games: number): TestSave => ({ version: 1, games });
const puts = (m: ReturnType<typeof makeOnline>) => m.server.callsTo("PUT", paths.save);
const exchanges = (m: ReturnType<typeof makeOnline>) =>
  m.server.callsTo("POST", "/api/auth/exchange");

/** A new page load: a new client over the same storage, server and local save (the reload). */
const reload = (m: ReturnType<typeof makeOnline>) =>
  createArcadeOnline({
    gameId: GAME,
    config: CONFIGURED,
    storage: m.storage,
    fetch: m.fetchSpy,
    now: m.now,
    save: m.adapter,
    onWipeLocal: () => {
      m.box.save = save(0);
    },
    identity: m.firebase.identity,
    linker: m.firebase.linker,
  });

describe("a local reset never overwrites a richer cloud save", () => {
  it("restores the cloud save when the cloud has not moved since the last sync", async () => {
    const m = makeOnline({ local: save(9) });
    await m.online.start();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(9));
    // The player resets the device (the cloud is untouched), then the app reloads.
    m.box.save = save(0);
    const second = reload(m);
    await second.start();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(9));
    expect(m.box.save).toEqual(save(9));
    expect(puts(m)).toHaveLength(1);
    expect(second.sync.state.get().status).toBe("synced");
  });

  it("uses the game's merge: progress made after the reset is merged with the cloud", async () => {
    const m = makeOnline({ local: save(9) });
    await m.online.start();
    m.box.save = save(2);
    await m.online.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(9));
    expect(m.box.save).toEqual(save(9));
  });

  it("still uploads ordinary progress and settings-only changes", async () => {
    const m = makeOnline({ local: save(3) });
    await m.online.start();
    m.box.save = save(4);
    await m.online.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(4));
  });

  it("an explicit 'erase the cloud save too' replaces the cloud copy, and survives going offline first", async () => {
    const m = makeOnline({ local: save(9) });
    await m.online.start();
    m.box.save = save(0);
    m.server.offline = true;
    expect((await m.online.sync.replaceCloud()).status).toBe("offline");
    expect(m.storage.entries.get(keys.syncForce)).toBe("1");
    m.server.offline = false;
    // A reload while the intent is pending: the empty local save wins, once.
    const second = reload(m);
    await second.start();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(0));
    expect(m.box.save).toEqual(save(0));
    expect(m.storage.entries.has(keys.syncForce)).toBe(false);
    // The intent is spent: later syncs are ordinary again.
    m.box.save = save(1);
    await second.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(1));
  });

  it("replaceCloud does nothing when online is not configured", async () => {
    const storage = createMemoryAdapter();
    const m = makeOnline({ config: { apiBase: "", firebase: null, fakeAuth: false } });
    expect((await m.online.sync.replaceCloud()).status).toBe("unavailable");
    expect(storage.entries.size).toBe(0);
    expect(m.fetchSpy).not.toHaveBeenCalled();
  });
});

describe("after sign out or deletion nothing is uploaded until the player starts again", () => {
  it("deleting the account but keeping the local progress: a reload makes no request", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.deleteAccount();
    expect(m.server.players.has("guest-1")).toBe(false);
    const calls = m.server.calls.length;

    const second = reload(m);
    await second.start();
    await second.resume();
    await second.afterGame();
    expect(m.server.calls.length).toBe(calls);
    expect(m.server.players.has("guest-1")).toBe(false);
    expect(m.box.save).toEqual(save(7));
    expect(second.sync.state.get().status).toBe("unavailable");
    expect(second.account.state.get()).toMatchObject({ kind: null, paused: true });
    expect(m.storage.entries.has(keys.session)).toBe(false);
    expect(m.storage.entries.has(keys.syncMeta)).toBe(false);
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(false);
  });

  it("the same holds in the session that deleted the account (no sync, no profile, no daily)", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.deleteAccount();
    const calls = m.server.calls.length;
    await m.online.resume();
    await m.online.afterGame();
    expect(await m.online.loadProfile()).toBeNull();
    expect(await m.online.daily.submit("2026-12-13", "AAA")).toMatchObject({ status: "queued" });
    expect((await m.online.leaderboard.fetch()).status).toBe("error");
    expect(m.server.calls.length).toBe(calls);
    expect(m.online.sync.state.get().status).toBe("unavailable");
  });

  it("signing out is the same: the local save is kept and not uploaded to a new guest", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.save("apple");
    await m.online.account.signOut();
    const calls = m.server.calls.length;
    const second = reload(m);
    await second.start();
    expect(m.server.calls.length).toBe(calls);
    expect(second.account.state.get().paused).toBe(true);
  });

  it("'turn on cloud save' starts a new guest, uploads this device's progress and clears the pause", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.deleteAccount();
    const second = reload(m);
    await second.start();
    const before = exchanges(m).length;
    await second.account.startFresh();
    expect(exchanges(m).length).toBe(before + 1);
    expect(second.account.state.get()).toMatchObject({
      kind: "guest",
      paused: false,
      phase: "idle",
    });
    expect(m.storage.entries.has(keys.paused)).toBe(false);
    await second.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(7));
    expect(second.sync.state.get().status).toBe("synced");
  });

  it("signing in to a saved profile also ends the pause and syncs", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.deleteAccount();
    const second = reload(m);
    await second.start();
    m.server.writeSave("saved-1", save(20));
    await second.account.signIn("apple");
    expect(second.account.state.get()).toMatchObject({ paused: false, phase: "idle" });
    await second.sync.run();
    expect(m.box.save).toEqual(save(20));
  });

  it("a failed 'turn on' keeps the pause", async () => {
    const m = makeOnline({ local: save(7) });
    await m.online.start();
    await m.online.account.deleteAccount();
    m.server.offline = true;
    await m.online.account.startFresh();
    expect(m.online.account.state.get()).toMatchObject({ phase: "failed", paused: true });
    expect(m.storage.entries.get(keys.paused)).toBe("1");
  });

  it("a build without online play never touches storage for the pause", async () => {
    const m = makeOnline({ config: { apiBase: "", firebase: null, fakeAuth: false } });
    await m.online.start();
    await m.online.account.signOut();
    await m.online.account.startFresh();
    expect([...m.storage.entries.keys()]).toEqual([]);
  });
});
