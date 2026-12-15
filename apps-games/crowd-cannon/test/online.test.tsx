import { isOnlineConfigured, readOnlineConfig } from "@web-games/arcade-online";
import {
  core,
  decodeMoves,
  emptySave,
  encodeMoves,
  type Move,
  mergeSaves,
  type Save,
  verifyClaim,
} from "@web-games/crowd-cannon-core";
import { createMemoryAdapter } from "@web-games/kit";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { TestHook } from "../src/dev/testHook";
import { createOnline, reportFinished } from "../src/online";
import { crowdCannonMerge, unionSave } from "../src/online/merge";
import { PROFILE_KEY } from "../src/save/profile";
import { createServices } from "../src/save/services";
import { BASE, CONFIG, fakeLinker, identity, MiniServer, paths } from "./helpers/server";
import { click, type Harness, mountApp } from "./support";

let live: Harness | null = null;
afterEach(() => {
  live?.unmount();
  live = null;
});

const wait = async (ms = 10): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

const stored = (progress: Partial<Save> = {}, daily: unknown = null): Record<string, string> => ({
  [PROFILE_KEY]: JSON.stringify({
    v: 1,
    data: {
      progress: {
        ...emptySave(),
        stars: emptySave().stars.map((_, i) => (i < 6 ? 3 : 0)),
        ...progress,
      },
      prefs: { highContrast: false, leftHanded: false, onboarded: true },
      daily,
    },
  }),
});

const configured = (server: MiniServer, extra: Record<string, unknown> = {}) => ({
  config: CONFIG,
  fetch: server.fetch,
  identity,
  linker: fakeLinker(server),
  ...extra,
});

const screenOf = (app: Harness): string | null =>
  app.container.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const body = (selector: string): HTMLElement | null =>
  document.body.querySelector<HTMLElement>(selector);

const openSettings = async (app: Harness): Promise<void> => {
  await click(app.container, "Settings");
  await wait();
};

const openAccount = async (app: Harness): Promise<void> => {
  await openSettings(app);
  await click(app.container, "Account");
  await wait();
};

/** Plays the scored daily of today through the real battle screen with the scripted sweeping player. */
const playScoredDaily = async (app: Harness, hook: TestHook): Promise<void> => {
  await click(app.container, /^Daily/);
  await click(app.container, /^Play for score/);
  await wait(30);
  hook.bot("sweep");
  hook.advance(14_000);
  await wait(50);
};

describe("without online configuration", () => {
  it("hides every online control and never touches the network", async () => {
    live = await mountApp(stored());
    expect(live.env.online.configured).toBe(false);
    await click(live.container, /^Daily/);
    expect(screenOf(live)).toBe("daily");
    expect(live.container.querySelector("[data-leaderboard]")).toBeNull();
    await click(live.container, "Back");
    await openSettings(live);
    expect(screenOf(live)).toBe("settings");
    expect(live.container.textContent).not.toContain("Account");
    expect(document.body.querySelector("[data-sync-badge]")).toBeNull();
  });

  it("does nothing online when a run finishes and queues nothing", async () => {
    const calls: string[] = [];
    live = await mountApp(stored(), undefined, {
      online: {
        fetch: async (url) => {
          calls.push(url);
          throw new Error("must not be called");
        },
      },
    });
    await reportFinished(live.env.online, { dailyDate: "2026-12-16", won: true, moves: "abc" });
    expect(await live.env.online.daily.submit("2026-12-16", "abc")).toEqual({
      status: "unavailable",
    });
    expect(calls).toEqual([]);
  });

  it("plays the scored daily to the end and keeps the encoded log for later", async () => {
    const hook = new TestHook();
    live = await mountApp(stored(), undefined, { hook });
    await playScoredDaily(live, hook);
    const profile = live.env.services.profile.get();
    expect(profile.daily?.status).toBe("done");
    expect(profile.daily?.won).toBe(true);
    expect(profile.daily?.moves).not.toBe("");
  });
});

describe("with online configuration", () => {
  it("shows the account card with the cloud badge and both sign-in buttons", async () => {
    const server = new MiniServer();
    live = await mountApp(stored(), undefined, { online: configured(server) });
    expect(live.env.online.configured).toBe(true);
    await openAccount(live);
    expect(live.container.textContent).toContain("Account");
    expect(body("[data-sync-badge]")).not.toBeNull();
    expect(body('[data-account-provider="apple"]')).not.toBeNull();
    expect(body('[data-account-provider="google"]')).not.toBeNull();
  });

  it("signs in as a guest on start, loading the profile with a Bearer token", async () => {
    const server = new MiniServer();
    live = await mountApp(stored(), undefined, { online: configured(server) });
    await wait(40);
    expect(server.callsTo("POST", "/api/auth/exchange")).toHaveLength(1);
    expect(server.callsTo("GET", paths.profile)).toHaveLength(1);
    expect(live.env.online.profile.get().status).toBe("ready");
  });

  it("links Apple to the guest, then offers sign out and delete", async () => {
    const server = new MiniServer();
    const linker = fakeLinker(server);
    live = await mountApp(stored(), undefined, { online: configured(server, { linker }) });
    await openAccount(live);
    (body('[data-account-provider="apple"]') as HTMLElement).click();
    await wait(40);
    expect(linker.calls).toContain("link:apple");
    // The new login is a new session: the app re-exchanges the token and reloads the profile.
    expect(server.callsTo("POST", "/api/auth/exchange").length).toBeGreaterThanOrEqual(2);
    expect(live.env.online.account.state.get().kind).toBe("apple");
    expect(body("[data-account-saved-with]")?.getAttribute("data-account-saved-with")).toContain(
      "apple",
    );
    expect(document.body.textContent).toContain("Sign out");
    expect(document.body.textContent).toContain("Delete account");
  });

  it("keeps the guest when the login belongs to a saved profile, or switches to it", async () => {
    const server = new MiniServer();
    let switched = 0;
    const linker = fakeLinker(server, {
      link: async () => ({
        status: "conflict",
        switchToSaved: async () => {
          switched += 1;
          server.linked = ["google"];
        },
      }),
    });
    live = await mountApp(stored(), undefined, { online: configured(server, { linker }) });
    await openAccount(live);
    (body('[data-account-provider="google"]') as HTMLElement).click();
    await wait(30);
    expect(body("[data-account-conflict]")).not.toBeNull();
    expect(live.env.online.account.state.get().phase).toBe("conflict");
    // Keep as guest: nothing changes, the local save stays.
    await act(async () => live?.env.online.account.keepGuest());
    expect(live.env.online.account.state.get().phase).toBe("idle");
    expect(switched).toBe(0);
    // Try again and switch.
    (body('[data-account-provider="google"]') as HTMLElement).click();
    await wait(30);
    await act(async () => {
      await live?.env.online.account.switchToSaved();
    });
    await wait(30);
    expect(switched).toBe(1);
    expect(live.env.online.account.state.get().kind).toBe("google");
  });

  it("shows the error code and stays usable when sign-in fails", async () => {
    const server = new MiniServer();
    const linker = fakeLinker(server, {
      link: async () => {
        throw Object.assign(new Error("boom"), { code: "auth/network-request-failed" });
      },
    });
    live = await mountApp(stored(), undefined, { online: configured(server, { linker }) });
    await openAccount(live);
    (body('[data-account-provider="apple"]') as HTMLElement).click();
    await wait(30);
    expect(body("[data-account-error-code]")?.textContent).toBe("auth/network-request-failed");
    await click(document.body, "Dismiss");
    expect(live.env.online.account.state.get().phase).toBe("idle");
    expect(screenOf(live)).toBe("settings");
  });

  it("signs out: the API session ends, the cloud bookkeeping is dropped and the save stays", async () => {
    const server = new MiniServer();
    server.linked = ["apple"];
    const linker = fakeLinker(server);
    live = await mountApp(stored({ coins: 77 }), undefined, {
      online: configured(server, { linker }),
    });
    await wait(40);
    await openAccount(live);
    expect(live.env.online.account.state.get().kind).toBe("apple");
    await click(document.body, "Sign out");
    await wait(30);
    expect(linker.calls).toContain("signOut");
    expect(live.env.online.account.state.get().kind).toBeNull();
    expect(live.env.services.profile.get().progress.coins).toBe(77);
    expect(server.deleted).toBe(false);
  });

  it("deletes the account on the server and, when asked, erases this device too", async () => {
    const server = new MiniServer();
    server.linked = ["google"];
    const linker = fakeLinker(server);
    let app: Harness | null = null;
    app = await mountApp(stored({ coins: 77 }), undefined, {
      online: configured(server, { linker, onWiped: () => app?.env.router.reset("onboarding") }),
    });
    live = app;
    await wait(40);
    await openAccount(app);
    await click(document.body, "Delete account");
    expect(body('[data-account-delete-step="1"]')).not.toBeNull();
    // Two confirmations; "also erase on this device" is ticked on the first.
    (body('[data-account-delete-step="1"] [role="switch"]') as HTMLElement).click();
    await wait();
    await click(document.body, "Continue");
    expect(body('[data-account-delete-step="2"]')).not.toBeNull();
    await click(document.body, "Delete my account");
    await wait(50);
    expect(server.callsTo("DELETE", paths.account)).toHaveLength(1);
    expect(server.deleted).toBe(true);
    expect(app.env.online.account.state.get().kind).toBeNull();
    expect(app.env.services.profile.get().progress.coins).toBe(0);
    expect(screenOf(app)).toBe("onboarding");
  });

  it("deletes the account but keeps this device's progress unless asked", async () => {
    const server = new MiniServer();
    server.linked = ["apple"];
    live = await mountApp(stored({ coins: 77 }), undefined, { online: configured(server) });
    await wait(40);
    await openAccount(live);
    await click(document.body, "Delete account");
    await click(document.body, "Continue");
    await click(document.body, "Delete my account");
    await wait(50);
    expect(server.deleted).toBe(true);
    expect(live.env.services.profile.get().progress.coins).toBe(77);
    expect(screenOf(live)).toBe("settings");
  });
});

describe("the daily challenge in the cloud", () => {
  it("submits the core-encoded input log of a won run and the core replay accepts it", async () => {
    const server = new MiniServer();
    const hook = new TestHook();
    live = await mountApp(stored(), undefined, { online: configured(server), hook });
    await wait(40);
    const today = live.env.services.today();
    await playScoredDaily(live, hook);
    await wait(40);

    const attempt = live.env.services.profile.get().daily;
    expect(attempt?.won).toBe(true);
    const [call] = server.callsTo("POST", paths.dailySubmit);
    // The payload is exactly the date and the core's encoding of the recorded input log.
    expect(call?.body).toEqual({ date: today, moves: attempt?.moves });
    const decoded = decodeMoves(call?.body?.moves as string);
    expect(decoded.ok).toBe(true);
    const moves = (decoded.ok ? decoded.moves : []) as Move[];
    expect(encodeMoves(moves)).toBe(call?.body?.moves);
    // The core accepts it: a valid, finished, won run whose score is the one the app showed.
    const replay = core.replay(core.dailySeed(today), moves, core.dailyOptions);
    expect(replay).toMatchObject({ valid: true, finished: true });
    expect(replay.score).toBeGreaterThan(0);
    expect(replay.score).toBe(attempt?.score);
    expect(
      verifyClaim(
        core.dailySeed(today),
        call?.body?.moves as string,
        replay.score,
        core.dailyOptions,
      ),
    ).toMatchObject({ ok: true });
    expect(server.daily.get(today)?.score).toBe(replay.score);
    // The finished battle also synced the progress save.
    expect(server.callsTo("PUT", paths.save).length).toBeGreaterThan(0);
  });

  it("never sends a lost run, practice or an unscored run", async () => {
    const server = new MiniServer();
    live = await mountApp(stored(), undefined, { online: configured(server) });
    await reportFinished(live.env.online, { dailyDate: "2026-12-16", won: false, moves: "x" });
    await reportFinished(live.env.online, { dailyDate: null, won: true, moves: "x" });
    expect(server.callsTo("POST", paths.dailySubmit)).toEqual([]);
  });

  it("queues the result while offline, keeps it across restarts and retries it", async () => {
    const server = new MiniServer();
    server.offline = true;
    const hook = new TestHook();
    live = await mountApp(stored(), undefined, { online: configured(server), hook });
    const today = live.env.services.today();
    await playScoredDaily(live, hook);
    await wait(40);
    expect(live.env.online.daily.state.get().pending).toBe(1);
    expect(server.daily.size).toBe(0);
    const queued = await live.env.services.adapter.get("arcade.crowd-cannon.online.daily-queue");
    expect(JSON.parse(queued as string)[0]).toMatchObject({
      date: today,
      moves: live.env.services.profile.get().daily?.moves,
    });
    // The app is offline-first: the result sheet still opens and the run is saved.
    await wait(800);
    expect(live.container.querySelector("[data-testid='result']")).not.toBeNull();
    // The network comes back and the app returns to the foreground.
    server.offline = false;
    await act(async () => {
      await live?.env.online.resume();
    });
    expect(live.env.online.daily.state.get().pending).toBe(0);
    expect(server.daily.has(today)).toBe(true);
    expect(server.daily.get(today)?.score).toBe(live.env.services.profile.get().daily?.score);
  });

  it("shows the board with the top entries and the player's own rank below them", async () => {
    const server = new MiniServer();
    for (let i = 0; i < 12; i += 1) {
      server.others.push({
        rank: 0,
        displayName: `Rival ${i + 1}`,
        score: 20_000 - i * 100,
        best: 20_000 - i * 100,
        movesCount: 10,
        isMe: false,
      });
    }
    const hook = new TestHook();
    live = await mountApp(stored(), undefined, { online: configured(server), hook });
    await wait(40);
    await playScoredDaily(live, hook);
    await wait(800);
    await click(live.container, "Done");
    await wait(60);
    expect(screenOf(live)).toBe("daily");
    const rows = live.container.querySelectorAll("[data-leaderboard-rank]");
    expect(rows.length).toBeGreaterThan(0);
    expect(live.container.textContent).toContain("Rival 1");
    // The server pages at 10; the player (a lower score than the rivals) is pinned below the top.
    const mine = live.container.querySelector('[data-leaderboard-me="true"] [data-me="true"]');
    expect(mine).not.toBeNull();
    expect(Number(mine?.getAttribute("data-leaderboard-rank"))).toBe(13);
  });

  it("says the board is offline instead of failing", async () => {
    const server = new MiniServer();
    server.offline = true;
    live = await mountApp(stored(), undefined, { online: configured(server) });
    await click(live.container, /^Daily/);
    await wait(30);
    expect(live.container.querySelector('[data-leaderboard-state="offline"]')).not.toBeNull();
    expect(screenOf(live)).toBe("daily");
  });
});

describe("cloud save sync", () => {
  const withStars = (level: number, stars: number, rest: Partial<Save> = {}): Save => ({
    ...emptySave(),
    stars: emptySave().stars.map((_, i) => (i === level - 1 ? stars : 0)),
    ...rest,
  });

  it("merges the cloud save into the local progress on start and uploads the union", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 1,
      version: core.saveVersion,
      payload: withStars(1, 3, { coins: 40, buildings: { ...emptySave().buildings, forge: 2 } }),
      updatedAt: "x",
    };
    live = await mountApp(stored({ stars: withStars(2, 2).stars, coins: 90 }), undefined, {
      online: configured(server),
    });
    await wait(60);
    const progress = live.env.services.profile.get().progress;
    expect(progress.stars[0]).toBe(3);
    expect(progress.stars[1]).toBe(2);
    expect(progress.coins).toBe(90);
    expect(progress.buildings.forge).toBe(2);
    const uploaded = server.callsTo("PUT", paths.save).at(-1)?.body?.payload as Save;
    expect(uploaded.stars.slice(0, 2)).toEqual([3, 2]);
  });

  it("lands a fresh install on home when the cloud restores cleared levels", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 1,
      version: core.saveVersion,
      payload: withStars(1, 3),
      updatedAt: "x",
    };
    live = await mountApp({}, undefined, { online: configured(server) });
    await wait(80);
    expect(live.env.services.profile.get().prefs.onboarded).toBe(true);
    expect(screenOf(live)).toBe("home");
  });

  it("resolves a revision conflict (another device wrote first) with the union", async () => {
    const server = new MiniServer();
    server.save = { revision: 1, version: core.saveVersion, payload: emptySave(), updatedAt: "x" };
    server.conflictOnNextPut = {
      revision: 2,
      version: core.saveVersion,
      payload: withStars(5, 3),
      updatedAt: "y",
    };
    live = await mountApp(stored({ stars: withStars(2, 1).stars }), undefined, {
      online: configured(server),
    });
    await wait(80);
    const stars = live.env.services.profile.get().progress.stars;
    expect(stars[1]).toBe(1);
    expect(stars[4]).toBe(3);
    expect(live.env.online.sync.state.get().status).toBe("synced");
  });

  it("never blocks play when the cloud save is refused or unreachable", async () => {
    const server = new MiniServer();
    server.offline = true;
    live = await mountApp(stored({ coins: 5 }), undefined, { online: configured(server) });
    await wait(40);
    expect(screenOf(live)).toBe("home");
    expect(live.env.online.sync.state.get().status).toBe("offline");
    expect(live.env.services.profile.get().progress.coins).toBe(5);
  });

  it("keeps a corrupt cloud save out of the local progress", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 3,
      version: core.saveVersion,
      payload: { nonsense: 1 },
      updatedAt: "x",
    };
    live = await mountApp(stored({ coins: 5 }), undefined, { online: configured(server) });
    await wait(60);
    expect(live.env.services.profile.get().progress.coins).toBe(5);
    expect(screenOf(live)).toBe("home");
  });
});

describe("the save merge", () => {
  const a = emptySave();
  const stars = (list: number[]): Save => ({ ...a, stars: a.stars.map((_, i) => list[i] ?? 0) });

  it("keeps local or server when one is the union of both, else merges", () => {
    expect(crowdCannonMerge(stars([3]), stars([3]))).toEqual({ choice: "local" });
    expect(crowdCannonMerge(stars([3, 3]), stars([3]))).toEqual({ choice: "local" });
    expect(crowdCannonMerge(stars([3]), stars([3, 3]))).toEqual({ choice: "server" });
    const result = crowdCannonMerge(stars([3, 0, 1]), stars([1, 2, 0]));
    expect(result.choice).toBe("merged");
    if (result.choice === "merged") expect(result.save.stars.slice(0, 3)).toEqual([3, 2, 1]);
  });

  it("is symmetric in what it keeps and never loses a record", () => {
    const x = { ...stars([3, 1]), coins: 10, tracks: { ...a.tracks, fire: 2 } };
    const y = { ...stars([1, 3]), coins: 50, tracks: { ...a.tracks, hp: 4 } };
    const xy = unionSave(x, y);
    const yx = unionSave(y, x);
    for (const m of [xy, yx]) {
      expect(m.stars.slice(0, 2)).toEqual([3, 3]);
      expect(m.coins).toBe(50);
      expect(m.tracks).toMatchObject({ fire: 2, hp: 4 });
    }
  });

  it("keeps this device's own sound and motion settings", () => {
    const local = { ...stars([1]), settings: { ...a.settings, sound: false, music: false } };
    const server = stars([3]);
    const merged = unionSave(local, server);
    expect(merged.settings).toEqual(local.settings);
    // The plain core merge would have taken the other save's switches on a tie of dates.
    expect(mergeSaves(server, local).settings).toEqual(server.settings);
    // Only settings differ: nothing to take from the cloud.
    expect(crowdCannonMerge(local, stars([1]))).toEqual({ choice: "local" });
  });

  it("keeps the longer streak when both saves played the same day", () => {
    const local = { ...a, lastDailyDate: "2026-12-16", dailyStreak: 2 };
    const server = { ...a, lastDailyDate: "2026-12-16", dailyStreak: 5 };
    expect(unionSave(local, server).dailyStreak).toBe(5);
    expect(unionSave(server, local).dailyStreak).toBe(5);
  });
});

describe("the online client", () => {
  const bare = () =>
    createOnline(createServices({ adapter: createMemoryAdapter() }), {
      fetch: async () => {
        throw new TypeError("offline");
      },
    });

  it("is unavailable and silent without a backend", async () => {
    const online = bare();
    expect(online.configured).toBe(false);
    await expect(online.start()).resolves.toBeUndefined();
    await expect(online.afterGame()).resolves.toBeUndefined();
    expect(await online.leaderboard.fetch()).toEqual({ status: "unavailable" });
  });

  it("reads the VITE_* values: a backend and either Firebase or the dev fake sign-in", () => {
    expect(readOnlineConfig({})).toMatchObject({ apiBase: "", firebase: null, fakeAuth: false });
    const partial = readOnlineConfig({
      VITE_API_BASE_URL: "https://x.test/",
      VITE_FIREBASE_API_KEY: "k",
    });
    expect(partial.apiBase).toBe("https://x.test");
    expect(partial.firebase).toBeNull();
    expect(isOnlineConfigured(partial)).toBe(false);
    const full = readOnlineConfig({
      VITE_API_BASE_URL: "https://x.test",
      VITE_FIREBASE_API_KEY: "k",
      VITE_FIREBASE_AUTH_DOMAIN: "d",
      VITE_FIREBASE_PROJECT_ID: "p",
      VITE_FIREBASE_APP_ID: "a",
    });
    expect(isOnlineConfigured(full)).toBe(true);
    // The fake sign-in never exists in a production build.
    expect(
      readOnlineConfig({
        VITE_API_BASE_URL: "https://x.test",
        VITE_ONLINE_FAKE_AUTH: "1",
        PROD: true,
      }).fakeAuth,
    ).toBe(false);
  });

  it("talks to the arcade routes of this game id", () => {
    expect(paths.dailySubmit).toBe("/api/games/arcade/crowd-cannon/daily");
    expect(paths.account).toBe("/api/games/arcade/crowd-cannon/account");
    expect(BASE).toBe("https://api.test");
  });
});
