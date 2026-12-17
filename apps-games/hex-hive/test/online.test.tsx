import { core, legalMoves, type Save } from "@web-games/hex-hive-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { byText, click, makeEnv, mount, settle, skipOnboarding, unmount } from "./helpers/env";
import { live, playOut } from "./helpers/play";
import { FakeServer, fakeFirebase, ONLINE_ENV, paths } from "./helpers/server";

let current: ReturnType<typeof makeEnv> | null = null;
afterEach(() => {
  if (current) unmount(current);
  current = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

/** Polls until a condition holds (the sign-in, sync and submit chains take several ticks). */
const until = async (check: () => boolean, label: string): Promise<void> => {
  for (let i = 0; i < 100; i += 1) {
    if (check()) return;
    await settle();
  }
  throw new Error(`timed out waiting for ${label}`);
};

const configured = async (options: { seeds?: number[]; server?: FakeServer } = {}) => {
  const server = options.server ?? new FakeServer();
  const firebase = fakeFirebase(server);
  const test = makeEnv({
    seeds: options.seeds ?? [8],
    online: { env: ONLINE_ENV, fetch: server.fetch, ...firebase },
  });
  skipOnboarding(test.adapter);
  current = test;
  await mount(test);
  return { test, server, firebase };
};

const goHome = async (test: { env: { router: { reset(name: "home"): void } } }): Promise<void> => {
  await act(async () => test.env.router.reset("home"));
  await settle();
};

const savedAs = (patch: Partial<Save>): Save => ({ ...core.emptySave(), ...patch });

describe("without configuration", () => {
  it("hides every online control and never touches the network", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", (...args: unknown[]) => {
      calls.push(String(args[0]));
      throw new Error("no network allowed");
    });
    const test = makeEnv({ seeds: [8] });
    skipOnboarding(test.adapter);
    current = test;
    await mount(test);
    expect(test.env.online.configured).toBe(false);
    expect(test.host.querySelector("[data-sync-badge]")).toBeNull();
    await click(byText(test.host, "Settings"));
    expect(byText(test.host, "Account")).toBeNull();
    expect(document.querySelector("[data-testid='account-entry']")).toBeNull();
    await goHome(test);
    await click(byText(test.host, "Daily hive"));
    expect(document.querySelector("[data-leaderboard]")).toBeNull();
    test.env.session.startDaily();
    playOut(test.env.session);
    await test.env.profile.flush();
    await settle();
    expect(test.env.profile.get().save.daily).not.toBeNull();
    expect(calls).toEqual([]);
  });

  it("stays hidden when the Firebase config is only partly given", async () => {
    const server = new FakeServer();
    const test = makeEnv({
      online: {
        env: { VITE_API_BASE_URL: "https://api.test", VITE_FIREBASE_API_KEY: "k" },
        fetch: server.fetch,
      },
    });
    expect(test.env.online.configured).toBe(false);
    expect(server.calls).toEqual([]);
  });
});

describe("account", () => {
  it("is reachable from settings: save with Apple, sign out, delete", async () => {
    const { test, server, firebase } = await configured();
    await click(byText(test.host, "Settings"));
    expect(document.querySelector("[data-testid='account-entry']")).not.toBeNull();
    await click(byText(test.host, "Account"));
    const sheet = () => document.querySelector("[data-account-sheet]");
    expect(sheet()?.textContent).toContain("Save your progress");
    await click(byText(document.body, "Apple"));
    await until(() => document.querySelector("[data-account-kind='apple']") !== null, "apple");
    expect(firebase.linked).toEqual(["apple"]);
    expect(sheet()?.textContent).toContain("Sign out");
    expect(sheet()?.textContent).toContain("Delete account");

    await click(byText(document.body, "Delete account"));
    await click(byText(document.body, "Continue"));
    await click(byText(document.body, "Delete my account"));
    await until(() => server.callsTo("DELETE", paths.account).length === 1, "deletion");
    await until(() => document.querySelector("[data-account-kind='apple']") === null, "signed out");
    expect(server.players.size).toBe(0);
    // The offline progress stays unless the player ticks "also erase".
    expect(test.env.profile.get().save.gamesPlayed).toBe(0);
  });

  it("erases the progress on this device only when the player ticks it", async () => {
    const { test, server } = await configured({ seeds: [9] });
    test.env.session.startClassic();
    playOut(test.env.session);
    await goHome(test);
    await click(byText(test.host, "Settings"));
    await click(byText(test.host, "Account"));
    await click(byText(document.body, "Apple"));
    await until(() => document.querySelector("[data-account-kind='apple']") !== null, "apple");
    await click(byText(document.body, "Delete account"));
    await click(byText(document.body, "Also erase my progress on this device", "button"));
    await click(byText(document.body, "Continue"));
    await click(byText(document.body, "Delete my account"));
    await until(() => server.callsTo("DELETE", paths.account).length === 1, "deletion");
    await until(() => test.env.profile.get().save.gamesPlayed === 0, "local progress erased");
    expect(test.env.session.state.get()).toBeNull();
  });

  it("signs out and keeps the local save", async () => {
    const { test } = await configured();
    test.env.session.startClassic();
    playOut(test.env.session);
    await goHome(test);
    await click(byText(test.host, "Settings"));
    await click(byText(test.host, "Account"));
    await click(byText(document.body, "Google"));
    await until(() => document.querySelector("[data-account-kind='google']") !== null, "google");
    await click(byText(document.body, "Sign out"));
    await until(
      () => document.querySelector("[data-account-kind='google']") === null,
      "signed out",
    );
    expect(test.env.profile.get().save.gamesPlayed).toBe(1);
  });
});

describe("daily board", () => {
  it("submits the core's move encoding and shows the leaderboard", async () => {
    const { test, server } = await configured();
    test.env.session.startDaily();
    playOut(test.env.session);
    const moves = core.encodeMoves(live(test.env.session).history.moves);
    expect(moves.length).toBeGreaterThan(5);
    await until(() => server.callsTo("POST", paths.dailySubmit).length === 1, "submission");
    const [call] = server.callsTo("POST", paths.dailySubmit);
    expect(call?.body).toEqual({ date: "2026-12-13", moves });
    await goHome(test);
    await click(byText(test.host, "Daily hive"));
    await until(() => document.querySelector("[data-leaderboard-state='ready']") !== null, "board");
    const row = document.querySelector("[data-leaderboard-rank='1']");
    expect(row?.getAttribute("data-me")).toBe("true");
    expect(row?.textContent).toContain(String(test.env.profile.get().save.daily?.score));
  });

  it("does not send a classic game or an abandoned daily", async () => {
    const { test, server } = await configured({ seeds: [3] });
    test.env.session.startDaily();
    test.env.session.swipe(legalMoves(live(test.env.session).history.present)[0] ?? 0);
    test.env.session.startClassic();
    playOut(test.env.session);
    await until(() => server.callsTo("GET", paths.save).length > 0, "sync after the game");
    await settle();
    expect(server.callsTo("POST", paths.dailySubmit)).toEqual([]);
  });
});

describe("cloud save", () => {
  it("merges the cloud copy into the local save on start and uploads the result", async () => {
    const server = new FakeServer();
    server.writeSave("guest-1", savedAs({ bestScore: 999, bestTier: 9, gamesPlayed: 9 }));
    const { test } = await configured({ server });
    await until(() => test.env.profile.get().save.bestScore === 999, "cloud save");
    expect(test.env.profile.get().save).toMatchObject({ bestTier: 9, gamesPlayed: 9 });
    await test.env.profile.flush();
    expect(JSON.parse((await test.adapter.get("hex-hive.save")) ?? "{}").data.bestScore).toBe(999);
    await until(
      () => document.querySelector("[data-sync-badge='synced']") !== null,
      "synced badge",
    );
  });

  it("uploads local progress and then merges a later cloud change", async () => {
    const { test, server } = await configured({ seeds: [4] });
    test.env.session.startClassic();
    playOut(test.env.session);
    const uploadedSave = (): Save | undefined => server.player("guest-1").save?.payload as Save;
    await until(() => uploadedSave()?.gamesPlayed === 1, "upload");
    const uploaded = uploadedSave() as Save;
    expect(uploaded.bestScore).toBe(test.env.profile.get().save.bestScore);
    const local = test.env.profile.get().save;
    server.writeSave("guest-1", { ...local, bestTier: 13, gamesPlayed: local.gamesPlayed + 2 });
    await test.env.online.resume();
    await until(() => test.env.profile.get().save.bestTier === 13, "merged cloud change");
    expect(test.env.profile.get().save.gamesPlayed).toBe(local.gamesPlayed + 2);
  });
});

describe("a reset from Settings (#54)", () => {
  it("keeps the cloud copy and restores it when the reset save is level with the cloud", async () => {
    const server = new FakeServer();
    const { test } = await configured({ server });
    // A best score with no game finished: the same progress number (0) as an empty save.
    test.env.profile.applySave(savedAs({ bestScore: 500, bestTier: 6 }));
    await test.env.profile.flush();
    await test.env.online.resume();
    const cloud = (): Save => server.player("guest-1").save?.payload as Save;
    await until(() => cloud()?.bestScore === 500, "upload");
    const puts = server.callsTo("PUT", paths.save).length;

    await click(byText(test.host, "Settings"));
    await click(byText(test.host, "Reset progress"));
    await click(byText(test.host, "Reset", "[role='dialog'] button"));
    await test.env.profile.flush();
    expect(test.env.profile.get().save.bestScore).toBe(0);
    await test.env.online.resume();
    await until(() => test.env.profile.get().save.bestScore === 500, "restore");
    expect(cloud().bestScore).toBe(500);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(puts);
  });
});

describe("network disabled", () => {
  it("plays, finishes a daily and restarts with every request failing", async () => {
    const { test, server } = await configured({ seeds: [6] });
    server.offline = true;
    await click(byText(test.host, "New game"));
    test.env.session.swipe(legalMoves(live(test.env.session).history.present)[0] ?? 0);
    playOut(test.env.session);
    expect(test.env.profile.get().save.gamesPlayed).toBe(1);
    test.env.session.startDaily();
    playOut(test.env.session);
    await test.env.profile.flush();
    await goHome(test);
    await until(() => document.querySelector("[data-sync-badge='offline']") !== null, "offline");
    expect(test.env.profile.get().save.daily?.date).toBe("2026-12-13");
    // The queued result and the sync wait for the network; play and screens carry on.
    server.offline = false;
    await test.env.online.resume();
    await until(() => server.player("guest-1").daily.size === 1, "queued submission");
    await goHome(test);
    expect(byText(test.host, "New game")).not.toBeNull();
  });
});
