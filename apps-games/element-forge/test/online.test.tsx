import { core, emptySave } from "@web-games/element-forge-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dailyPayload } from "../src/online/report";
import type { DailyRecord } from "../src/state/types";
import {
  byText,
  click,
  createTestEnv,
  DAY,
  flush,
  KEY_OF,
  type Mounted,
  mountApp,
  press,
  resetDom,
  type TestEnv,
} from "./helpers/env";
import { FakeApi, ONLINE_ENV, paths } from "./helpers/fakeApi";
import { untilOver } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  resetDom();
  vi.restoreAllMocks();
});

const online = (api: FakeApi, extra: Parameters<typeof createTestEnv>[0] = {}): TestEnv =>
  createTestEnv({
    onlineEnv: ONLINE_ENV,
    fetch: api.fetch,
    identity: api.identity,
    linker: api.linker,
    ...extra,
  });

const open = async (test: TestEnv): Promise<HTMLElement> => {
  mounted = await mountApp(test.env);
  const root = mounted.container;
  const skip = [...root.querySelectorAll("button")].find((b) => b.textContent === "Skip");
  if (skip) await click(skip);
  return root;
};

const openSettings = async (root: HTMLElement): Promise<void> => {
  await click(byText(root, "button", "Settings"));
};

/** Stores a daily board that needs one more swipe to end, then plays that swipe. */
const finishDaily = async (test: TestEnv, root: HTMLElement): Promise<number[]> => {
  const seed = core.dailySeed(DAY);
  const all = untilOver(seed);
  test.env.store.update((save) => ({
    ...save,
    onboarded: true,
    daily: {
      date: DAY,
      run: { seed, moves: core.encodeMoves(all.slice(0, -1)), undosLeft: 0 },
      status: "playing",
      score: 0,
      tier: 0,
      moveCount: all.length - 1,
    },
  }));
  await click(byText(root, "button", "Daily forge"));
  await click(byText(root, "button", "Resume today's board"));
  await press(KEY_OF[all[all.length - 1] as number] as string);
  await flush(20);
  return all;
};

describe("without online configuration", () => {
  it("hides every piece of online UI and never calls the network", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("network must not be used")));
    const test = createTestEnv({ fetch: fetchSpy, onlineEnv: {} });
    expect(test.env.online).toBeUndefined();
    const root = await open(test);
    await openSettings(root);
    expect(root.textContent).not.toContain("Account");
    expect(root.querySelector("[data-account-entry]")).toBeNull();
    expect(root.querySelector("[data-sync-badge]")).toBeNull();
    await click(root.querySelector('[aria-label="Back"]'));
    await click(byText(root, "button", "Daily forge"));
    expect(root.querySelector("[data-leaderboard]")).toBeNull();
    expect(root.textContent).not.toContain("leaderboard");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stays fully playable: a daily board can be finished and is recorded locally", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("network must not be used")));
    const test = createTestEnv({ fetch: fetchSpy, onlineEnv: {} });
    const root = await open(test);
    await finishDaily(test, root);
    expect(test.env.store.get().daily?.status).toBe("finished");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("treats a partial config (no Firebase and no fake auth) as not configured", () => {
    const test = createTestEnv({ onlineEnv: { VITE_API_BASE_URL: "https://api.test" } });
    expect(test.env.online).toBeUndefined();
  });
});

describe("account", () => {
  it("is reachable from settings and offers Apple and Google sign-in", async () => {
    const api = new FakeApi();
    const test = online(api);
    const root = await open(test);
    await openSettings(root);
    expect(root.querySelector("[data-account-entry]")).not.toBeNull();
    await click(byText(root, "button", "Account and cloud save"));
    await flush(20);
    const sheet = document.querySelector("[data-account-sheet]");
    expect(sheet).not.toBeNull();
    expect(sheet?.querySelector('[data-account-provider="apple"]')).not.toBeNull();
    expect(sheet?.querySelector('[data-account-provider="google"]')).not.toBeNull();
    expect(sheet?.textContent).toContain("Delete account");
  });

  it("links Apple to the guest, then signs out and deletes the account", async () => {
    const api = new FakeApi();
    const test = online(api);
    const root = await open(test);
    await openSettings(root);
    await click(byText(root, "button", "Account and cloud save"));
    await flush(20);
    await click(document.querySelector('[data-account-provider="apple"]'));
    await flush(20);
    expect(api.providers).toEqual(["apple"]);
    const sheet = document.querySelector("[data-account-sheet]") as HTMLElement;
    expect(sheet.textContent).toContain("Saved with Apple");
    expect(sheet.textContent).toContain("Sign out");
    // Deleting takes two confirmations and calls DELETE on the account route.
    await click(byText(sheet, "button", "Delete account"));
    await click(byText(sheet, "button", "Continue"));
    expect(api.deleted).toBe(0);
    await click(byText(sheet, "button", "Delete my account"));
    await flush(20);
    expect(api.deleted).toBe(1);
  });

  it("keeps the local progress after deleting the account unless the player asks to erase it", async () => {
    const api = new FakeApi();
    const test = online(api);
    const root = await open(test);
    test.env.store.update((save) => ({
      ...save,
      profile: { ...save.profile, best: 777, games: 3 },
    }));
    await openSettings(root);
    await click(byText(root, "button", "Account and cloud save"));
    await flush(20);
    await click(document.querySelector('[data-account-provider="google"]'));
    await flush(20);
    const sheet = document.querySelector("[data-account-sheet]") as HTMLElement;
    await click(byText(sheet, "button", "Delete account"));
    await click(byText(sheet, "button", "Continue"));
    await click(byText(sheet, "button", "Delete my account"));
    await flush(20);
    expect(test.env.store.get().profile.best).toBe(777);
  });

  it("erases this device too when the player ticks the option", async () => {
    const api = new FakeApi();
    const test = online(api);
    const root = await open(test);
    test.env.store.update((save) => ({
      ...save,
      profile: { ...save.profile, best: 777, games: 3 },
    }));
    await openSettings(root);
    await click(byText(root, "button", "Account and cloud save"));
    await flush(20);
    await click(document.querySelector('[data-account-provider="apple"]'));
    await flush(20);
    const sheet = document.querySelector("[data-account-sheet]") as HTMLElement;
    await click(byText(sheet, "button", "Delete account"));
    await click(sheet.querySelector('[role="switch"]'));
    await click(byText(sheet, "button", "Continue"));
    await click(byText(sheet, "button", "Delete my account"));
    await flush(20);
    expect(test.env.store.get().profile).toEqual(emptySave());
  });
});

describe("cloud save", () => {
  it("uploads this device's profile when the cloud has none", async () => {
    const api = new FakeApi();
    const test = online(api);
    await test.env.boot();
    test.env.store.update((save) => ({ ...save, profile: { ...save.profile, best: 321 } }));
    await test.env.online?.sync.run();
    const puts = api.callsTo("PUT", paths.save);
    expect(puts.length).toBeGreaterThan(0);
    const body = puts.at(-1)?.body as { payload: { best: number }; version: number };
    expect(body.payload.best).toBe(321);
    expect(body.version).toBe(core.saveVersion);
  });

  it("merges a cloud save from another device into the local profile on start", async () => {
    const api = new FakeApi();
    api.writeSave({
      version: 2,
      best: 5000,
      bestTier: 7,
      games: 12,
      book: 0b11111111,
      catalysts: 5,
    });
    const test = online(api);
    await test.env.boot();
    test.env.store.update((save) => ({
      ...save,
      profile: { ...save.profile, best: 100, bestTier: 2, games: 2, book: 0b100000000011 },
    }));
    await test.env.online?.sync.run();
    const profile = test.env.store.get().profile;
    expect(profile.best).toBe(5000);
    expect(profile.bestTier).toBe(7);
    expect(profile.games).toBe(12);
    expect(profile.book).toBe(0b100011111111);
  });

  it("ignores a cloud save that fails the core validation and keeps playing", async () => {
    const api = new FakeApi();
    api.writeSave({ version: 2, best: "lots" });
    const test = online(api);
    await test.env.boot();
    await flush(20);
    expect(test.env.store.get().profile).toEqual(emptySave());
  });
});

describe("daily board online", () => {
  it("submits exactly the core encoding of the moves when the board ends", async () => {
    const api = new FakeApi();
    const test = online(api);
    const root = await open(test);
    const all = await finishDaily(test, root);
    expect(api.submitted).toEqual([{ date: DAY, moves: core.encodeMoves(all) }]);
    expect(dailyPayload(test.env.store.get().daily)).toEqual({
      date: DAY,
      moves: core.encodeMoves(all),
    });
  });

  it("builds no payload for an unfinished board (playing or given up) or one with no moves", () => {
    const run = { seed: 1, moves: "", undosLeft: 0 };
    const record: DailyRecord = {
      date: DAY,
      run,
      status: "playing",
      score: 0,
      tier: 0,
      moveCount: 0,
    };
    expect(dailyPayload(null)).toBeNull();
    expect(dailyPayload(record)).toBeNull();
    const moved = { ...record, run: { ...run, moves: core.encodeMoves([0, 1]) } };
    expect(dailyPayload({ ...moved, status: "playing" })).toBeNull();
    expect(dailyPayload({ ...moved, status: "gave-up" })).toBeNull();
    expect(dailyPayload({ ...moved, status: "finished" })).toEqual({
      date: DAY,
      moves: core.encodeMoves([0, 1]),
    });
    expect(dailyPayload({ ...record, status: "finished" })).toBeNull();
  });

  it("shows the leaderboard on the daily screen", async () => {
    const api = new FakeApi();
    api.board = [
      { rank: 1, displayName: "Ember", score: 4096, best: 4096, movesCount: 300, isMe: false },
    ];
    const test = online(api);
    const root = await open(test);
    await click(byText(root, "button", "Daily forge"));
    await flush(20);
    const board = root.querySelector("[data-leaderboard]");
    expect(board).not.toBeNull();
    expect(board?.textContent).toContain("Ember");
    expect(board?.textContent).toContain("4096");
  });
});

describe("with the network down", () => {
  it("plays a whole daily board offline, queues the result and shows a retry", async () => {
    const api = new FakeApi();
    api.offline = true;
    const test = online(api);
    const root = await open(test);
    const all = await finishDaily(test, root);
    expect(test.env.store.get().daily?.status).toBe("finished");
    expect(test.env.store.get().daily?.run.moves).toBe(core.encodeMoves(all));
    expect(api.submitted).toEqual([]);
    expect(test.env.online?.daily.state.get().pending).toBe(1);
    // The leaderboard says so, and the daily screen still works.
    await new Promise((resolve) => setTimeout(resolve, 750));
    await click(byText(root, "button", "Home"));
    await click(byText(root, "button", "Daily forge"));
    await flush(20);
    expect(root.querySelector('[data-leaderboard-state="offline"]')).not.toBeNull();
    expect(root.textContent).toContain("Today's board is done");
    // The queued result goes out as soon as the network is back.
    api.offline = false;
    await test.env.online?.resume();
    expect(api.submitted).toEqual([{ date: DAY, moves: core.encodeMoves(all) }]);
    expect(test.env.online?.daily.state.get().pending).toBe(0);
  });

  it("plays classic games and opens settings while every request fails", async () => {
    const api = new FakeApi();
    api.offline = true;
    const test = online(api);
    const root = await open(test);
    await click(byText(root, "button", "New game"));
    await press("ArrowLeft");
    await press("ArrowUp");
    expect(root.querySelector(".ef-board")).not.toBeNull();
    await click(root.querySelector('[aria-label="Open menu"]'));
    await click(byText(root, "button", "Settings"));
    expect(root.querySelector("[data-account-entry]")).not.toBeNull();
    expect(root.querySelector("[data-sync-badge]")?.getAttribute("data-status")).toBe("offline");
  });
});
