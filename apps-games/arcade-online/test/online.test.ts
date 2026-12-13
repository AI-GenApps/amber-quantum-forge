import { describe, expect, it, vi } from "vitest";
import { readOnlineConfig } from "../src/config";
import { createArcadeOnline } from "../src/online";
import { localGame, makeOnline, setup } from "./helpers";

describe("with no configuration", () => {
  it("every service reports unavailable, nothing throws and the network is never touched", async () => {
    const { storage, fetchSpy, now } = setup();
    const game = localGame();
    const online = createArcadeOnline({
      gameId: "tide-tiles",
      config: readOnlineConfig({}),
      storage,
      fetch: fetchSpy,
      now,
      save: game.adapter,
    });
    expect(online.configured).toBe(false);
    await expect(online.start()).resolves.toBeUndefined();
    await expect(online.resume()).resolves.toBeUndefined();
    await expect(online.afterGame()).resolves.toBeUndefined();
    expect(await online.loadProfile()).toBeNull();
    expect((await online.sync.run()).status).toBe("unavailable");
    expect(await online.daily.submit("2026-12-13", "AB")).toEqual({ status: "unavailable" });
    expect(await online.leaderboard.fetch()).toEqual({ status: "unavailable" });
    expect(online.account.canSignIn).toBe(false);
    await online.account.save("apple");
    await online.account.signOut();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storage.entries.size).toBe(0);
    expect(game.box.stores).toBe(0);
  });

  it("is also unavailable with a backend but no way to sign in", async () => {
    const m = makeOnline({
      config: { apiBase: "https://api.test", firebase: null, fakeAuth: false },
    });
    expect(m.online.configured).toBe(false);
    await m.online.start();
    expect(m.fetchSpy).not.toHaveBeenCalled();
  });
});

describe("with configuration", () => {
  it("start loads the profile, syncs the save and flushes the queue in one go", async () => {
    const m = makeOnline({ local: { version: 1, games: 4 } });
    await m.online.start();
    expect(m.online.profile.get().status).toBe("ready");
    expect(m.online.sync.state.get().status).toBe("synced");
    expect(m.server.player("guest-1").save?.payload).toEqual({ version: 1, games: 4 });
  });

  it("sets the leaderboard name and keeps the profile signal current", async () => {
    const m = makeOnline();
    await m.online.start();
    const updated = await m.online.setDisplayName("Ann");
    expect(updated.displayName).toBe("Ann");
    expect(m.online.profile.get().profile?.displayName).toBe("Ann");
    const off = makeOnline({ config: { apiBase: "", firebase: null, fakeAuth: false } });
    await expect(off.online.setDisplayName("Ann")).rejects.toMatchObject({
      code: "online_unavailable",
    });
  });

  it("a failing network never rejects start, resume or afterGame", async () => {
    const m = makeOnline();
    m.server.offline = true;
    await expect(m.online.start()).resolves.toBeUndefined();
    await expect(m.online.resume()).resolves.toBeUndefined();
    await expect(m.online.afterGame()).resolves.toBeUndefined();
    expect(m.online.sync.state.get().status).toBe("offline");
    expect(m.online.profile.get().status).toBe("error");
  });

  it("uses the fake guest for e2e and dev, without sign-in buttons", async () => {
    const { storage, server, now } = setup();
    const exchanged: string[] = [];
    const spy = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/auth/exchange"))
        exchanged.push(JSON.parse(String(init?.body)).idToken);
      return server.fetch(url, init);
    });
    const online = createArcadeOnline({
      gameId: "tide-tiles",
      config: { apiBase: "https://api.test", firebase: null, fakeAuth: true },
      storage,
      fetch: spy,
      now,
      save: localGame().adapter,
    });
    expect(online.configured).toBe(true);
    expect(online.account.canSignIn).toBe(false);
    await online.loadProfile();
    expect(exchanged[0]).toMatch(/^e2e\.guest-/);
  });
});
