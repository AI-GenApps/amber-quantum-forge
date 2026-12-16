import { describe, expect, it } from "vitest";
import { onlineKeys } from "../src/keys";
import { createSync } from "../src/sync";
import { type MergeResult, type SyncAdapter, saveDigest } from "../src/sync-merge";
import { GAME, makeOnline, paths, type TestSave } from "./helpers";

const keys = onlineKeys(GAME);

/** A save with a counter a game can spend (`coins`) and a progress number that only grows. */
interface Wallet extends TestSave {
  readonly coins: number;
}
const wallet = (games: number, coins: number): Wallet => ({ version: 1, games, coins });

/** Like every game's merge: the best of each counter. */
const maxMerge = (local: Wallet, server: Wallet): MergeResult<Wallet> => {
  const merged = wallet(Math.max(local.games, server.games), Math.max(local.coins, server.coins));
  if (saveDigest(merged) === saveDigest(local)) return { choice: "local" };
  if (saveDigest(merged) === saveDigest(server)) return { choice: "server" };
  return { choice: "merged", save: merged };
};

interface WalletOptions {
  readonly progress?: boolean;
  readonly merge?: SyncAdapter<Wallet>["merge"];
  readonly adopt?: boolean;
}

/** A sync over the fake server with a wallet save (the online object only supplies api and auth). */
const walletSync = (initial: Wallet, options: WalletOptions = {}) => {
  const m = makeOnline();
  const box = { save: initial, stores: 0, adopts: 0 };
  const adapter: SyncAdapter<Wallet> = {
    saveVersion: 1,
    load: async () => box.save,
    store: async (value) => {
      box.save = value;
      box.stores += 1;
    },
    validate: (input) => ({ ok: true, value: input as Wallet }),
    ...(options.progress === false ? {} : { progressOf: (value: Wallet) => value.games }),
    merge: options.merge ?? maxMerge,
    ...(options.adopt
      ? {
          adopt: async (value: Wallet) => {
            box.save = value;
            box.adopts += 1;
          },
        }
      : {}),
  };
  const sync = createSync({
    configured: true,
    api: m.online.api,
    auth: m.online.auth,
    storage: m.storage,
    metaKey: keys.syncMeta,
    forceKey: keys.syncForce,
    adapter,
    now: m.now,
  });
  const puts = () => m.server.callsTo("PUT", paths.save);
  return { m, box, sync, puts, cloud: () => m.server.player("guest-1").save };
};

/** Holds the next `GET save` until `release()` is called: a sync that is "in flight". */
const gateSaveReads = (m: ReturnType<typeof makeOnline>) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let armed = true;
  m.fetchSpy.mockImplementation(async (url, init) => {
    if (armed && (init?.method ?? "GET") === "GET" && url.endsWith(paths.save)) {
      armed = false;
      const answer = await m.server.fetch(url, init);
      await gate;
      return answer;
    }
    return m.server.fetch(url, init);
  });
  return { release: () => release() };
};

const tick = async (): Promise<void> => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

describe("#54 item 1: signing out pauses before the session is dropped", () => {
  it("a sync that starts while the session is being dropped signs nobody in and uploads nothing", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    const exchanges = () => m.server.callsTo("POST", "/api/auth/exchange").length;
    const before = { exchanges: exchanges(), puts: m.server.callsTo("PUT", paths.save).length };
    // The moment the stored session goes away, another trigger (a resume, a game end) starts a sync.
    const remove = m.storage.remove.bind(m.storage);
    m.storage.remove = async (key: string) => {
      await remove(key);
      if (key === keys.session) void m.online.sync.run();
    };
    await m.online.account.signOut();
    await tick();
    expect(exchanges()).toBe(before.exchanges);
    expect(m.server.callsTo("PUT", paths.save)).toHaveLength(before.puts);
    expect(m.storage.entries.has(keys.session)).toBe(false);
    expect(m.online.sync.state.get().status).toBe("unavailable");
  });

  it("an in-flight sync that learns the cloud has a save does not store it after a wipe", async () => {
    const m = makeOnline({ local: { version: 1, games: 1 } });
    await m.online.start();
    m.server.writeSave("guest-1", { version: 1, games: 40 });
    const gate = gateSaveReads(m);
    const running = m.online.sync.run();
    await tick();
    await m.online.account.deleteAccount({ wipeLocal: true });
    expect(m.box.save.games).toBe(0);
    gate.release();
    await running;
    // The cloud copy of the profile that was left must not come back onto the wiped device.
    expect(m.box.save.games).toBe(0);
    expect(m.storage.entries.has(keys.syncMeta)).toBe(false);
    expect(m.online.sync.state.get().status).toBe("unavailable");
  });

  it("a sign in that was on its way when the player signed out does not bring the session back", async () => {
    const m = makeOnline({ local: { version: 1, games: 3 } });
    // No session yet: the first sync is signing in a guest when the player leaves.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    m.fetchSpy.mockImplementation(async (url, init) => {
      const answer = await m.server.fetch(url, init);
      if (url.endsWith("/api/auth/exchange")) await held;
      return answer;
    });
    const running = m.online.sync.run();
    await tick();
    await m.online.account.signOut();
    release();
    await running;
    expect(m.storage.entries.has(keys.session)).toBe(false);
    expect(m.online.auth.uid()).toBeNull();
    expect(m.server.callsTo("PUT", paths.save)).toHaveLength(0);
  });
});

describe("#54 item 2: a local reset is not an ordinary change", () => {
  it("coins in the cloud, none stars (equal progress): the reset restores them instead of overwriting", async () => {
    const t = walletSync(wallet(0, 500));
    await t.sync.run();
    expect(t.cloud()?.payload).toEqual(wallet(0, 500));
    await t.sync.resetLocal(() => {
      t.box.save = wallet(0, 0);
    });
    await t.sync.run();
    expect(t.cloud()?.payload).toEqual(wallet(0, 500));
    expect(t.box.save).toEqual(wallet(0, 500));
    expect(t.puts()).toHaveLength(1);
  });

  it("a game without a progress number (Element Forge) is restored too", async () => {
    const t = walletSync(wallet(3, 90), { progress: false });
    await t.sync.run();
    await t.sync.resetLocal(() => {
      t.box.save = wallet(0, 0);
    });
    await t.sync.run();
    expect(t.cloud()?.payload).toEqual(wallet(3, 90));
    expect(t.box.save).toEqual(wallet(3, 90));
  });

  it("a reload right after the reset does not upload the empty save", async () => {
    const t = walletSync(wallet(0, 500));
    await t.sync.run();
    await t.sync.resetLocal(() => {
      t.box.save = wallet(0, 0);
    });
    expect(t.m.storage.entries.has(keys.syncMeta)).toBe(false);
    // A new page load: a fresh sync over the same storage, local save and server.
    const reloaded = createSync({
      configured: true,
      api: t.m.online.api,
      auth: t.m.online.auth,
      storage: t.m.storage,
      metaKey: keys.syncMeta,
      forceKey: keys.syncForce,
      adapter: {
        saveVersion: 1,
        load: async () => t.box.save,
        store: async (value) => {
          t.box.save = value;
        },
        validate: (input) => ({ ok: true, value: input as Wallet }),
        merge: maxMerge,
      },
      now: t.m.now,
    });
    await reloaded.run();
    expect(t.cloud()?.payload).toEqual(wallet(0, 500));
    expect(t.puts()).toHaveLength(1);
  });

  it("a sync that read the old save before the reset gives up and leaves no base behind", async () => {
    const t = walletSync(wallet(0, 500));
    await t.sync.run();
    const gate = gateSaveReads(t.m);
    t.box.save = wallet(0, 400); // a spend: the running sync would upload this
    const running = t.sync.run();
    await tick();
    await t.sync.resetLocal(() => {
      t.box.save = wallet(0, 0);
    });
    gate.release();
    await running;
    expect(t.puts()).toHaveLength(1);
    expect(t.m.storage.entries.has(keys.syncMeta)).toBe(false);
    await t.sync.run();
    expect(t.cloud()?.payload).toEqual(wallet(0, 500));
    expect(t.box.save).toEqual(wallet(0, 500));
  });

  it("'also erase my cloud save' after a reset still replaces the cloud copy", async () => {
    const t = walletSync(wallet(0, 500));
    await t.sync.run();
    await t.sync.resetLocal(() => {
      t.box.save = wallet(0, 0);
    });
    await t.sync.replaceCloud();
    expect(t.cloud()?.payload).toEqual(wallet(0, 0));
    expect(t.box.save).toEqual(wallet(0, 0));
  });

  it("only runs the reset when online is not configured", async () => {
    const t = walletSync(wallet(1, 1));
    const off = createSync({
      configured: false,
      api: t.m.online.api,
      auth: t.m.online.auth,
      storage: t.m.storage,
      metaKey: keys.syncMeta,
      adapter: {
        saveVersion: 1,
        load: async () => t.box.save,
        store: async () => undefined,
        validate: (input) => ({ ok: true, value: input as Wallet }),
      },
      now: t.m.now,
    });
    let ran = 0;
    await off.resetLocal(() => {
      ran += 1;
    });
    expect(ran).toBe(1);
    expect(t.m.fetchSpy).not.toHaveBeenCalled();
  });
});

describe("#54 item 3: ask on the behind path waits for the player", () => {
  const asking = { merge: () => ({ choice: "ask" }) as const };

  it("does not push a save that is behind the cloud when the merge asks", async () => {
    const t = walletSync(wallet(5, 10), asking);
    await t.sync.run();
    t.box.save = wallet(2, 10); // behind the cloud copy: a fresh install, say
    await t.sync.run();
    expect(t.sync.state.get().status).toBe("conflict");
    expect(t.sync.state.get().conflict).toBeTruthy();
    expect(t.cloud()?.payload).toEqual(wallet(5, 10));
    expect(t.puts()).toHaveLength(1);
  });

  it("honours the player's answer: the cloud copy", async () => {
    const t = walletSync(wallet(5, 10), asking);
    await t.sync.run();
    t.box.save = wallet(2, 10);
    await t.sync.run();
    await t.sync.resolveConflict("server");
    expect(t.box.save).toEqual(wallet(5, 10));
    expect(t.sync.state.get().status).toBe("synced");
    expect(t.puts()).toHaveLength(1);
  });

  it("honours the player's answer: this device", async () => {
    const t = walletSync(wallet(5, 10), asking);
    await t.sync.run();
    t.box.save = wallet(2, 10);
    await t.sync.run();
    await t.sync.resolveConflict("local");
    expect(t.cloud()?.payload).toEqual(wallet(2, 10));
    expect(t.sync.state.get().status).toBe("synced");
  });

  it("'local' on the behind path uploads this device, as documented", async () => {
    const t = walletSync(wallet(5, 10), { merge: () => ({ choice: "local" }) });
    await t.sync.run();
    t.box.save = wallet(2, 10);
    await t.sync.run();
    expect(t.cloud()?.payload).toEqual(wallet(2, 10));
  });
});

describe("#54 item 4: unchanged since the last sync means the cloud copy is adopted as it is", () => {
  it("coins spent on the other device are not refunded", async () => {
    const t = walletSync(wallet(4, 500));
    await t.sync.run();
    t.m.server.writeSave("guest-1", wallet(4, 450)); // the other device spent 50
    await t.sync.run();
    expect(t.box.save).toEqual(wallet(4, 450));
    expect(t.cloud()?.payload).toEqual(wallet(4, 450));
    expect(t.puts()).toHaveLength(1);
    // The revision is adopted: the next sync has nothing to do.
    await t.sync.run();
    expect(t.puts()).toHaveLength(1);
  });

  it("uses the game's exact `adopt` when it has one (a store that unions would refund)", async () => {
    const t = walletSync(wallet(4, 500), { adopt: true });
    await t.sync.run();
    t.m.server.writeSave("guest-1", wallet(4, 450));
    await t.sync.run();
    expect(t.box.adopts).toBe(1);
    expect(t.box.save).toEqual(wallet(4, 450));
  });

  it("a save that the cloud took back to an older state (undo, new game) is not overridden", async () => {
    const t = walletSync(wallet(9, 100));
    await t.sync.run();
    t.m.server.writeSave("guest-1", wallet(8, 100));
    await t.sync.run();
    expect(t.box.save).toEqual(wallet(8, 100));
  });

  it("still merges when this device changed too", async () => {
    const t = walletSync(wallet(4, 500));
    await t.sync.run();
    t.m.server.writeSave("guest-1", wallet(6, 450));
    t.box.save = wallet(4, 480);
    await t.sync.run();
    expect(t.box.save).toEqual(wallet(6, 480));
    expect(t.cloud()?.payload).toEqual(wallet(6, 480));
  });

  it("a change that lands while the cloud is answering is merged, not overwritten", async () => {
    const t = walletSync(wallet(4, 500));
    await t.sync.run();
    t.m.server.writeSave("guest-1", wallet(4, 450));
    const gate = gateSaveReads(t.m);
    const running = t.sync.run();
    await tick();
    t.box.save = wallet(5, 470); // the player finished a game meanwhile
    gate.release();
    await running;
    expect(t.box.save).toEqual(wallet(5, 470));
    expect(t.cloud()?.payload).toEqual(wallet(5, 470));
  });
});
