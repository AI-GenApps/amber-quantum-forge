import {
  core,
  dailySeed,
  decodeMoves,
  encodeMoves,
  legalMoves,
  type Move,
  type Save,
} from "@web-games/tide-tiles-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  button,
  byText,
  click,
  createTestEnv,
  flush,
  go,
  type Mounted,
  mountApp,
  type TestEnv,
  TODAY_ISO,
} from "./helpers/env";
import { FakeArcadeServer, fakeFirebase, ONLINE_CONFIG, paths } from "./helpers/server";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
});

interface Rig {
  readonly test: TestEnv;
  readonly server: FakeArcadeServer;
  readonly firebase: ReturnType<typeof fakeFirebase>;
}

const rig = (seed?: Partial<Save>): Rig => {
  const server = new FakeArcadeServer();
  const firebase = fakeFirebase(server);
  const test = createTestEnv({
    online: {
      config: ONLINE_CONFIG,
      fetch: server.fetch,
      identity: firebase.identity,
      linker: firebase.linker,
    },
  });
  if (seed) test.services.save.update((s) => ({ ...s, ...seed }));
  return { test, server, firebase };
};

const openApp = async (test: TestEnv, route?: "settings" | "daily"): Promise<HTMLElement> => {
  test.services.meta.update((m) => ({ ...m, onboarded: true }));
  await test.services.flush();
  mounted = await mountApp(test.env);
  if (route) await go(test.router, route);
  return mounted.container;
};

/** Plays the daily board to its end with the first legal swipe; returns the swipes in order. */
const playDaily = (test: TestEnv): Move[] => {
  expect(test.session.open("daily", false)).toBe("ok");
  const played: Move[] = [];
  for (;;) {
    const view = test.session.view.get();
    if (view === null || view.over) return played;
    const move = legalMoves(view.state)[0];
    if (move === undefined || !test.session.swipe(move)) return played;
    played.push(move);
  }
};

describe("account entry in settings", () => {
  it("reaches the account sheet with Apple and Google sign-in when configured", async () => {
    const { test, server, firebase } = rig();
    const root = await openApp(test, "settings");
    expect(test.online.configured).toBe(true);
    expect(root.querySelector("[data-account-entry]")).not.toBeNull();
    await click(root.querySelector("[data-account-entry]") as Element);
    const sheet = document.querySelector("[data-account-sheet]");
    expect(sheet).not.toBeNull();
    expect(sheet?.textContent).toContain("Continue with Apple");
    expect(sheet?.textContent).toContain("Continue with Google");

    await click(byText(document.body, "button", "Continue with Apple"));
    expect(firebase.linked).toEqual(["apple"]);
    expect(server.player("guest-1").providers).toEqual(["apple"]);
    expect(document.querySelector("[data-account-saved-with]")?.textContent).toContain("Apple");
  });

  it("signs out and keeps the local save", async () => {
    const { test, firebase } = rig({ bestScore: 777 });
    const root = await openApp(test, "settings");
    await click(root.querySelector("[data-account-entry]") as Element);
    await click(byText(document.body, "button", "Continue with Google"));
    await click(button(document.body, "Sign out"));
    expect(firebase.signedOut.count).toBe(1);
    expect(test.services.save.get().bestScore).toBe(777);
    expect(document.querySelector("[data-account-saved-with]")).toBeNull();
  });

  it("deletes the account on the server after two confirmations", async () => {
    const { test, server } = rig({ bestScore: 500 });
    const root = await openApp(test, "settings");
    await click(root.querySelector("[data-account-entry]") as Element);
    await click(byText(document.body, "button", "Continue with Apple"));
    await click(button(document.body, "Delete account"));
    expect(server.callsTo("DELETE", paths.account)).toHaveLength(0);
    await click(byText(document.body, "button", "Continue"));
    expect(server.callsTo("DELETE", paths.account)).toHaveLength(0);
    await click(byText(document.body, "button", "Delete my account"));
    expect(server.callsTo("DELETE", paths.account)).toHaveLength(1);
    expect(server.players.has("guest-1")).toBe(false);
    // Without the "also erase" tick the progress on this device stays.
    expect(test.services.save.get().bestScore).toBe(500);
  });

  it("erases this device too when the player ticks the option", async () => {
    const { test } = rig({ bestScore: 500 });
    const root = await openApp(test, "settings");
    await click(root.querySelector("[data-account-entry]") as Element);
    await click(byText(document.body, "button", "Continue with Apple"));
    await click(button(document.body, "Delete account"));
    await click(byText(document.body, "button", "Also erase my progress on this device"));
    await click(byText(document.body, "button", "Continue"));
    await click(byText(document.body, "button", "Delete my account"));
    expect(test.services.save.get().bestScore).toBe(0);
  });

  it("shows the cloud-save chip next to the entry", async () => {
    const { test } = rig();
    const root = await openApp(test, "settings");
    await flush();
    expect(root.querySelector("[data-sync-badge]")?.getAttribute("data-status")).toBe("synced");
  });
});

describe("cloud save sync", () => {
  it("merges this device with the cloud copy on start and uploads the result", async () => {
    const { test, server } = rig({
      bestScore: 300,
      bestTier: 5,
      gamesPlayed: 2,
      daily: { "2026-12-11": 40 },
    });
    server.writeSave("guest-1", {
      ...core.emptySave(),
      bestScore: 200,
      bestTier: 7,
      gamesPlayed: 6,
      daily: { "2026-12-12": 60 },
    });
    await openApp(test);
    const local = test.services.save.get();
    expect(local).toMatchObject({ bestScore: 300, bestTier: 7, gamesPlayed: 6 });
    expect(local.daily).toEqual({ "2026-12-12": 60, "2026-12-11": 40 });
    expect(server.player("guest-1").save?.payload).toEqual(local);
    expect(core.validateSave(server.player("guest-1").save?.payload).ok).toBe(true);
  });

  it("takes a cloud save that holds everything", async () => {
    const { test, server } = rig();
    server.writeSave("guest-1", { ...core.emptySave(), bestScore: 900, gamesPlayed: 4 });
    await openApp(test);
    expect(test.services.save.get()).toMatchObject({ bestScore: 900, gamesPlayed: 4 });
  });

  it("syncs again after a finished run", async () => {
    const { test, server } = rig();
    await openApp(test);
    const before = server.callsTo("PUT", paths.save).length;
    playDaily(test);
    await flush();
    expect(server.callsTo("PUT", paths.save).length).toBeGreaterThan(before);
    const cloud = server.player("guest-1").save?.payload as Save;
    expect(cloud.daily[TODAY_ISO]).toBe(test.services.save.get().daily[TODAY_ISO]);
  });
});

describe("a reset from Settings (#54)", () => {
  it("keeps the cloud copy and restores it when the reset save is level with the cloud", async () => {
    // A best tier and no score or game: the same progress number as an empty save.
    const { test, server } = rig({ bestTier: 6 });
    const root = await openApp(test, "settings");
    await flush();
    const cloud = (): Save => server.player("guest-1").save?.payload as Save;
    expect(cloud().bestTier).toBe(6);
    const puts = server.callsTo("PUT", paths.save).length;

    await click(button(root, "Reset progress"));
    await click(button(root, "Reset"));
    await flush();
    expect(test.services.save.get().bestTier).toBe(0);
    await test.online.resume();
    await flush();
    expect(cloud().bestTier).toBe(6);
    expect(test.services.save.get().bestTier).toBe(6);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(puts);
  });
});

describe("daily board submission and leaderboard", () => {
  it("submits exactly the core's move encoding and the server replays it to the same score", async () => {
    const { test, server } = rig();
    await openApp(test);
    const played = playDaily(test);
    await flush();
    const posts = server.callsTo("POST", paths.dailySubmit);
    expect(posts).toHaveLength(1);
    const body = posts[0]?.body as { date: string; moves: string };
    expect(body.date).toBe(TODAY_ISO);
    expect(body.moves).toBe(encodeMoves(played));
    expect(body.moves).toBe(test.services.meta.get().dailyRun?.moves);
    const decoded = decodeMoves(body.moves);
    expect(decoded.ok && decoded.moves).toEqual(played);
    const replayed = core.replay(dailySeed(TODAY_ISO), played, core.dailyOptions);
    expect(replayed.valid && replayed.finished).toBe(true);
    expect(server.player("guest-1").daily.get(TODAY_ISO)?.score).toBe(
      test.services.save.get().daily[TODAY_ISO],
    );
    expect(replayed.score).toBe(test.services.save.get().daily[TODAY_ISO]);
  });

  it("does not submit classic runs", async () => {
    const { test, server } = rig();
    await openApp(test);
    test.session.open("classic", false);
    for (;;) {
      const view = test.session.view.get();
      if (view === null || view.over) break;
      const move = legalMoves(view.state)[0];
      if (move === undefined || !test.session.swipe(move)) break;
    }
    await flush();
    expect(server.callsTo("POST", paths.dailySubmit)).toHaveLength(0);
  });

  it("shows the daily leaderboard with the player's own row", async () => {
    const { test, server } = rig();
    server.player("other").daily.set(TODAY_ISO, { score: 99999, moves: "AAAA" });
    await openApp(test);
    playDaily(test);
    await flush();
    await go(test.router, "daily");
    const root = document.querySelector("[data-screen=daily]") as HTMLElement;
    expect(root.querySelector("[data-daily-leaderboard]")).not.toBeNull();
    const rows = [...root.querySelectorAll("[data-leaderboard-rank]")];
    expect(rows.length).toBe(2);
    expect(root.querySelector('[data-me="true"]')).not.toBeNull();
    expect(
      server.callsTo("GET", paths.leaderboard).some((call) => call.path.includes(TODAY_ISO)),
    ).toBe(true);
  });
});

describe("without a network", () => {
  it("plays and banks a daily board while every request fails, queueing the result", async () => {
    const { test, server } = rig();
    server.offline = true;
    const root = await openApp(test, "daily");
    expect(root.querySelector("[data-daily-leaderboard]")).not.toBeNull();
    expect(root.querySelector('[data-leaderboard-state="offline"]')).not.toBeNull();
    const played = playDaily(test);
    await flush();
    expect(played.length).toBeGreaterThan(0);
    expect(test.session.view.get()?.over).toBe(true);
    expect(test.services.save.get().daily[TODAY_ISO]).toBeGreaterThan(0);
    expect(test.online.daily.state.get().pending).toBe(1);

    // The network comes back: the next resume sends the queued result.
    server.offline = false;
    await test.online.resume();
    await flush();
    expect(test.online.daily.state.get().pending).toBe(0);
    expect(server.player("guest-1").daily.get(TODAY_ISO)).toBeDefined();
  });

  it("keeps the whole app usable when the server answers errors", async () => {
    const { test } = rig();
    const failing = createTestEnv({
      adapter: test.adapter,
      online: {
        config: ONLINE_CONFIG,
        fetch: async () => new Response("boom", { status: 500 }),
        identity: { idToken: async () => "firebase:guest-1" },
      },
    });
    const root = await openApp(failing, "settings");
    await go(failing.router, "home");
    expect(root.querySelector("[data-screen=home]")).not.toBeNull();
    playDaily(failing);
    expect(failing.session.view.get()?.over).toBe(true);
  });
});
