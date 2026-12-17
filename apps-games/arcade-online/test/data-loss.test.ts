import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { onlineKeys } from "../src/keys";
import { createArcadeOnline } from "../src/online";
import { createSync } from "../src/sync";
import type { SyncAdapter } from "../src/sync-merge";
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

  it("still uploads ordinary progress", async () => {
    const m = makeOnline({ local: save(3) });
    await m.online.start();
    m.box.save = save(4);
    await m.online.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(4));
  });

  it("still uploads a change that keeps the progress number the same (settings, a note)", async () => {
    const m = makeOnline({ local: { version: 1, games: 3, note: "a" } });
    await m.online.start();
    m.box.save = { version: 1, games: 3, note: "b" };
    await m.online.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual({ version: 1, games: 3, note: "b" });
    expect(m.box.save).toEqual({ version: 1, games: 3, note: "b" });
  });

  it("an explicit 'erase the cloud save too' replaces the cloud copy, and survives going offline first", async () => {
    const m = makeOnline({ local: save(9) });
    await m.online.start();
    m.box.save = save(0);
    m.server.offline = true;
    expect((await m.online.sync.replaceCloud()).status).toBe("offline");
    // Tied to the account it was made for.
    expect(m.storage.entries.get(keys.syncForce)).toBe("guest-1");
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
    expect((await m.online.leaderboard.fetch()).status).toBe("off");
    expect(m.online.profile.get()).toMatchObject({ status: "idle", errorCode: null });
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

/** A save with a counter that a game can spend (coins) and a progress number that only grows. */
interface Wallet extends TestSave {
  readonly coins: number;
}

describe("a deliberate decrease is not undone by the merge", () => {
  const walletGame = (initial: Wallet) => {
    const box = { save: initial };
    const adapter: SyncAdapter<Wallet> = {
      saveVersion: 1,
      load: async () => box.save,
      store: async (value) => {
        box.save = value;
      },
      validate: (input) => ({ ok: true, value: input as Wallet }),
      progressOf: (value) => value.games,
      // Like every game's merge: the best of each counter.
      merge: (local, server) => ({
        choice: "merged",
        save: {
          version: 1,
          games: Math.max(local.games, server.games),
          coins: Math.max(local.coins, server.coins),
        },
      }),
    };
    return { box, adapter };
  };

  it("coins spent (same progress, fewer coins) go up as they are", async () => {
    const m = makeOnline();
    const game = walletGame({ version: 1, games: 4, coins: 500 });
    const sync = createSync({
      configured: true,
      api: m.online.api,
      auth: m.online.auth,
      storage: m.storage,
      metaKey: keys.syncMeta,
      adapter: game.adapter,
      now: m.now,
    });
    await sync.run();
    game.box.save = { version: 1, games: 4, coins: 450 };
    await sync.run();
    expect(game.box.save.coins).toBe(450);
    expect(m.server.player("guest-1").save?.payload).toEqual({ version: 1, games: 4, coins: 450 });
  });
});

describe("a choice to erase the cloud save belongs to one account", () => {
  it("does not overwrite another account's save after signing in to it", async () => {
    const m = makeOnline({ local: save(9) });
    await m.online.start();
    // Reset with "erase the cloud save too" while offline.
    m.box.save = save(0);
    m.server.offline = true;
    await m.online.sync.replaceCloud();
    expect(m.storage.entries.get(keys.syncForce)).toBe("guest-1");
    m.server.offline = false;
    // The player signs in to another profile that has 50 games in the cloud, and plays one.
    m.server.writeSave("saved-1", save(50));
    await m.online.account.signIn("apple");
    expect(m.online.auth.uid()).toBe("saved-1");
    expect(m.storage.entries.has(keys.syncForce)).toBe(false);
    await m.online.sync.run();
    m.box.save = save(51);
    await m.online.sync.run();
    expect(m.server.player("saved-1").save?.payload).toEqual(save(51));
  });

  it("ignores and drops a stored choice made for a different uid", async () => {
    const m = makeOnline({ local: save(0) });
    m.server.writeSave("guest-1", save(30));
    await m.storage.set(keys.syncForce, "someone-else");
    await m.online.start();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(30));
    expect(m.box.save).toEqual(save(30));
    expect(m.storage.entries.has(keys.syncForce)).toBe(false);
  });
});

describe("a player who is already signed in keeps syncing", () => {
  it("has a session but no stored pause flag: nothing is paused", async () => {
    const m = makeOnline({ local: save(2) });
    await m.online.start();
    expect(m.storage.entries.has(keys.session)).toBe(true);
    expect(m.storage.entries.has(keys.paused)).toBe(false);
    const second = reload(m);
    await second.start();
    expect(second.account.state.get().paused).toBe(false);
    m.box.save = save(3);
    await second.sync.run();
    expect(m.server.player("guest-1").save?.payload).toEqual(save(3));
    expect(second.sync.state.get().status).toBe("synced");
  });
});
