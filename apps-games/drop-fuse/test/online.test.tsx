import { dailySeed, emptySave, encodeMoves, type Save } from "@web-games/drop-fuse-core";
import { afterEach, describe, expect, it } from "vitest";
import { dropInto, type Run } from "../src/game/run";
import { paths } from "./helpers/cloud";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountHome,
  screenName,
  type TestEnv,
  TODAY,
  tapColumn,
  waitFor,
} from "./helpers/env";
import { columns } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
});

const openSettings = async (root: ParentNode): Promise<void> => {
  await click(byText(root, "button", "Settings"));
  expect(screenName(root)).toBe("settings");
};

/** Plays today's daily board to its end through the run service (the UI path is the same service). */
const finishDaily = async (test: TestEnv): Promise<Run> => {
  const { runs, profile } = test.env.services;
  let run = runs.startDaily() as Run;
  for (const column of columns(7, 4000)) {
    if (run.state.over) break;
    run = dropInto(run, column).run;
    runs.keep(run);
  }
  expect(run.state.over).toBe(true);
  runs.finish(run);
  await profile.flush();
  return run;
};

describe("without online configuration", () => {
  it("shows no online UI, makes no request and plays a whole daily", async () => {
    const test = createTestEnv();
    expect(test.env.online.configured).toBe(false);
    mounted = await mountHome(test);
    const root = mounted.container;

    await openSettings(root);
    expect(root.querySelector('[data-testid="account-entry"]')).toBeNull();
    expect(root.querySelector("[data-account-sheet], [data-sync-badge]")).toBeNull();
    expect(root.textContent).not.toContain("Sign in");

    const run = await finishDaily(test);
    expect(test.env.services.profile.get().save.daily?.score).toBe(run.state.score);
    await click(root.querySelector('button[aria-label="Go back"]'));
    await click(byText(root, "button", "Daily Drop"));
    expect(screenName(root)).toBe("daily");
    expect(root.querySelector('[data-testid="daily-leaderboard"]')).toBeNull();
    expect(root.querySelector("[data-leaderboard]")).toBeNull();
    expect(test.requests).toEqual([]);
  });

  it("answers every online call as unavailable without touching storage", async () => {
    const test = createTestEnv();
    const { online } = test.env;
    await online.start();
    await online.resume();
    await online.afterGame();
    expect(await online.daily.submit(TODAY, "0")).toEqual({ status: "unavailable" });
    expect(await online.leaderboard.fetch(TODAY)).toEqual({ status: "unavailable" });
    expect(test.requests).toEqual([]);
    expect([...test.adapter.entries.keys()].filter((key) => key.startsWith("arcade."))).toEqual([]);
  });
});

describe("with the network down", () => {
  it("keeps the game fully playable and says the cloud is offline", async () => {
    const test = createTestEnv({ online: "cloud" });
    test.cloud.offline = true;
    expect(test.env.online.configured).toBe(true);
    mounted = await mountHome(test);
    const root = mounted.container;

    await click(byText(root, "button", "New game"));
    expect(screenName(root)).toBe("game");
    for (const column of [0, 1, 2, 3, 4, 0, 1]) await tapColumn(root, column);
    expect(test.env.services.profile.get().save.current).not.toBeNull();
    expect(root.querySelectorAll(".df-tile").length).toBeGreaterThan(0);

    const run = await finishDaily(test);
    await flush(4);
    expect(test.env.services.profile.get().save.daily?.score).toBe(run.state.score);
    // The finished daily waits in the queue for the network.
    expect(test.env.online.daily.state.get().pending).toBe(1);
    expect(test.cloud.callsTo("POST", paths.dailySubmit)).toHaveLength(0);
    expect(test.cloud.callsTo("PUT", paths.save)).toHaveLength(0);
  });

  it("shows the offline state in settings and nothing blocks the toggles", async () => {
    const test = createTestEnv({ online: "cloud" });
    test.cloud.offline = true;
    mounted = await mountHome(test);
    const root = mounted.container;
    await openSettings(root);
    expect(root.querySelector('[data-testid="account-entry"]')).not.toBeNull();
    await waitFor(() => root.querySelector('[data-sync-badge="offline"]'));
    await click(byText(root, '[role="switch"]', "Vibration"));
    expect(test.env.services.settings.get().haptics).toBe(false);
  });
});

describe("account", () => {
  it("is reachable from settings: sign in with Apple, sign out and delete the account", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    const root = mounted.container;
    await openSettings(root);
    await waitFor(() => root.querySelector('[data-sync-badge="synced"]'));
    expect(root.textContent).toContain("Account");

    await click(byText(root, "button", "Account and cloud save"));
    await waitFor(() => document.querySelector('[data-account-kind="guest"]'));
    const apple = document.querySelector('[data-account-provider="apple"]');
    expect(apple).not.toBeNull();
    expect(document.querySelector('[data-account-provider="google"]')).not.toBeNull();

    await click(apple);
    await waitFor(() => document.querySelector('[data-account-saved-with="apple"]'));
    expect(test.cloud.player("guest-1").providers).toEqual(["apple"]);

    // Delete: two confirmations, the offline progress stays.
    test.env.services.profile.update((p) => ({ ...p, save: { ...p.save, bestScore: 321 } }));
    await click(byText(document, "button", "Delete account"));
    await click(byText(document, "button", "Continue"));
    await waitFor(() => document.querySelector('[data-account-delete-step="2"]'));
    await click([...document.querySelectorAll("[data-account-delete-step] button")].at(-1) ?? null);
    await waitFor(() => test.cloud.callsTo("DELETE", paths.account).length === 1);
    expect(test.cloud.players.has("guest-1")).toBe(false);
    expect(test.env.services.profile.get().save.bestScore).toBe(321);
  });

  it("signs out and keeps the local save", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    const root = mounted.container;
    test.env.services.profile.update((p) => ({ ...p, save: { ...p.save, bestScore: 77 } }));
    await openSettings(root);
    await click(byText(root, "button", "Account and cloud save"));
    await waitFor(() => document.querySelector('[data-account-provider="google"]'));
    await click(document.querySelector('[data-account-provider="google"]'));
    await waitFor(() => document.querySelector('[data-account-saved-with="google"]'));
    await click(byText(document, "button", "Sign out"));
    await waitFor(() => document.querySelector('[data-account-kind="off"]'));
    expect(test.cloud.callsTo("DELETE", paths.account)).toHaveLength(0);
    expect(test.env.services.profile.get().save.bestScore).toBe(77);
  });
});

describe("cloud save", () => {
  const cloudSave: Save = {
    ...emptySave(),
    bestScore: 5000,
    highestTier: 9,
    longestChain: 2,
    gamesPlayed: 12,
  };

  it("merges the cloud copy into the local one and uploads the result", async () => {
    const test = createTestEnv({ online: "cloud" });
    test.cloud.writeSave("guest-1", cloudSave);
    test.env.services.profile.update((p) => ({
      ...p,
      save: { ...p.save, bestScore: 100, longestChain: 7, gamesPlayed: 3 },
    }));
    mounted = await mountHome(test);
    await waitFor(() => test.cloud.callsTo("PUT", paths.save).length === 1);
    const expected = { ...cloudSave, longestChain: 7 };
    await waitFor(() => test.env.services.profile.get().save.longestChain === 7);
    expect(test.env.services.profile.get().save).toEqual(expected);
    expect(test.cloud.player("guest-1").save?.payload).toEqual(expected);
  });

  it("takes the cloud copy on a fresh device without uploading", async () => {
    const test = createTestEnv({ online: "cloud" });
    test.cloud.writeSave("guest-1", cloudSave);
    mounted = await mountHome(test);
    await waitFor(() => test.env.services.profile.get().save.gamesPlayed === 12);
    expect(test.env.services.profile.get().save).toEqual(cloudSave);
    expect(test.cloud.callsTo("PUT", paths.save)).toHaveLength(0);
  });

  it("uploads a game finished here", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    await waitFor(() => test.env.online.sync.state.get().status === "synced");
    await finishDaily(test);
    const payload = await waitFor(
      () => test.cloud.player("guest-1").save?.payload as Save | undefined,
    );
    expect(payload.gamesPlayed).toBe(1);
    expect(payload.daily?.date).toBe(TODAY);
  });
});

describe("a reset from Settings (#54)", () => {
  it("keeps the cloud copy and restores it when the reset save is level with the cloud", async () => {
    const test = createTestEnv({ online: "cloud" });
    // A best score with no game finished: the same progress number (0) as an empty save.
    mounted = await mountHome(test);
    await waitFor(() => test.env.online.sync.state.get().status === "synced");
    test.env.services.profile.update((p) => ({ ...p, save: { ...p.save, bestScore: 5000 } }));
    await test.env.online.resume();
    const cloud = (): Save => test.cloud.player("guest-1").save?.payload as Save;
    await waitFor(() => (cloud()?.bestScore === 5000 ? true : null));
    const puts = test.cloud.callsTo("PUT", paths.save).length;

    await openSettings(mounted.container);
    await click(byText(mounted.container, "button", "Reset progress"));
    await click(byText(mounted.container, '[role="dialog"] button', "Yes"));
    await flush(6);
    expect(test.env.services.profile.get().save.bestScore).toBe(0);
    await test.env.online.resume();
    await waitFor(() => (test.env.services.profile.get().save.bestScore === 5000 ? true : null));
    expect(cloud().bestScore).toBe(5000);
    expect(test.cloud.callsTo("PUT", paths.save)).toHaveLength(puts);
  });
});

describe("daily leaderboard", () => {
  it("submits the finished board with the core move encoding and shows the board", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    const root = mounted.container;
    await waitFor(() => test.env.online.sync.state.get().status === "synced");

    const run = await finishDaily(test);
    const call = await waitFor(() => test.cloud.callsTo("POST", paths.dailySubmit)[0]);
    expect(call.body).toEqual({ date: TODAY, moves: encodeMoves(run.moves) });
    expect(run.seed).toBe(dailySeed(TODAY));
    expect(test.cloud.player("guest-1").daily.get(TODAY)?.score).toBe(run.state.score);

    await click(byText(root, "button", "Daily Drop"));
    expect(screenName(root)).toBe("daily");
    const row = await waitFor(() =>
      root.querySelector('[data-leaderboard-rank="1"][data-me="true"]'),
    );
    expect(row.textContent).toContain(String(run.state.score));
    expect(test.cloud.callsTo("GET", paths.leaderboard)[0]?.path).toContain(`date=${TODAY}`);
  });

  it("sends nothing for a board that was given up before it ended", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    await waitFor(() => test.env.online.sync.state.get().status === "synced");
    const { runs } = test.env.services;
    let run = runs.startDaily() as Run;
    for (const column of [0, 1, 2]) run = dropInto(run, column).run;
    runs.keep(run);
    runs.finish(run);
    await flush(6);
    expect(test.cloud.callsTo("POST", paths.dailySubmit)).toHaveLength(0);
    expect(test.env.online.daily.state.get().pending).toBe(0);
  });

  it("does not submit a classic game", async () => {
    const test = createTestEnv({ online: "cloud" });
    mounted = await mountHome(test);
    await waitFor(() => test.env.online.sync.state.get().status === "synced");
    const run = test.env.services.runs.startClassic();
    test.env.services.runs.finish(dropInto(run, 0).run);
    await flush(6);
    expect(test.cloud.callsTo("POST", paths.dailySubmit)).toHaveLength(0);
  });
});
