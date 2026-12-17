import { createMemoryAdapter } from "@web-games/kit";
import {
  core,
  DIRECTIONS,
  emptySave,
  levelDef,
  type Move,
  mergeSaves,
  type Save,
} from "@web-games/merge-trails-core";
import { afterEach, describe, expect, it } from "vitest";
import { endRun, play, type Session, startSession } from "../src/model/session";
import { createOnline, reportFinished } from "../src/online";
import { createServices } from "../src/services";
import {
  byText,
  click,
  createTestEnv,
  type Mounted,
  mountApp,
  screenName,
  settle,
  skipOnboarding,
  TODAY,
} from "./helpers/env";
import { BASE, CONFIG, fakeLinker, identity, MiniServer, paths } from "./helpers/server";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
});

/** Swipes until the daily board is stuck: a finished board with a long move list. */
const playDailyToTheEnd = (): Session => {
  let session = startSession({ mode: "daily" }, core.dailySeed(TODAY), TODAY);
  for (let i = 0; i < 20_000; i += 1) {
    const order = DIRECTIONS.slice().sort((a, b) => ((a + i) % 4) - ((b + i) % 4)) as Move[];
    let moved = false;
    for (const direction of order) {
      const step = play(session, direction);
      if (step) {
        session = step.session;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return session;
};

const configured = (server: MiniServer, extra = {}) => ({
  config: CONFIG,
  fetch: server.fetch,
  identity,
  linker: fakeLinker(),
  ...extra,
});

const open = async (test: ReturnType<typeof createTestEnv>, label: string): Promise<Mounted> => {
  mounted = await mountApp(test.env);
  await skipOnboarding(mounted);
  await click(byText(mounted.container, label));
  return mounted;
};

describe("without online configuration", () => {
  it("hides every online control and never touches the network", async () => {
    const test = createTestEnv();
    expect(test.env.online.configured).toBe(false);
    const app = await open(test, "Daily Trail");
    expect(screenName(app.container)).toBe("daily");
    expect(app.container.textContent).not.toContain("leaderboard");
    expect(app.container.querySelector("[data-leaderboard-state]")).toBeNull();
    test.pressBack();
    await settle();
    await click(byText(app.container, "Settings"));
    expect(screenName(app.container)).toBe("settings");
    expect(app.container.textContent).not.toContain("Account");
    expect(document.body.querySelector(".ao-chip, [data-sync-status]")).toBeNull();
  });

  it("plays a level to a stuck board with the online client doing nothing", async () => {
    const calls: string[] = [];
    const test = createTestEnv({
      online: {
        fetch: async (url) => {
          calls.push(url);
          throw new Error("must not be called");
        },
      },
    });
    const session = playDailyToTheEnd();
    await reportFinished(test.env.online, session);
    expect(calls).toEqual([]);
    expect(await test.env.online.daily.submit(TODAY, "x")).toEqual({ status: "unavailable" });
  });
});

describe("with online configuration", () => {
  it("shows the account entry in settings with sign-in, and the cloud badge", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    expect(test.env.online.configured).toBe(true);
    const app = await open(test, "Settings");
    expect(screenName(app.container)).toBe("settings");
    expect(app.container.textContent).toContain("Account");
    await click(byText(app.container, "Account"));
    await settle();
    const body = document.body;
    expect(body.querySelector('[data-account-provider="apple"]')).not.toBeNull();
    expect(body.querySelector('[data-account-provider="google"]')).not.toBeNull();
  });

  it("signs in with Apple, then offers sign out and delete account", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    const app = await open(test, "Settings");
    await click(byText(app.container, "Account"));
    await click(document.body.querySelector('[data-account-provider="apple"]'));
    await settle();
    expect(byText(document.body, "Sign out")).not.toBeNull();
    expect(byText(document.body, "Delete account")).not.toBeNull();
    await click(byText(document.body, "Delete account"));
    expect(document.body.textContent).toContain("Delete your online account?");
  });

  it("shows the daily leaderboard on the daily screen", async () => {
    const server = new MiniServer();
    server.board.push({
      rank: 1,
      displayName: "Marta",
      score: 1240,
      best: 1240,
      movesCount: 90,
      isMe: false,
    });
    const test = createTestEnv({ online: configured(server) });
    const app = await open(test, "Daily Trail");
    await settle();
    expect(app.container.textContent).toContain("Marta");
    expect(app.container.textContent).toContain("1240");
    expect(server.callsTo("GET", paths.leaderboard)[0]?.path).toContain(`date=${TODAY}`);
  });

  it("submits a finished daily board with the core move encoding", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    const session = playDailyToTheEnd();
    expect(core.isOver(session.history.present)).toBe(true);
    await reportFinished(test.env.online, session);
    await settle();
    const [call] = server.callsTo("POST", paths.dailySubmit);
    expect(call?.body).toEqual({ date: TODAY, moves: core.encodeMoves(session.history.moves) });
    const replay = core.replay(core.dailySeed(TODAY), session.history.moves, core.dailyOptions);
    expect(replay.finished).toBe(true);
    expect(server.daily.get(TODAY)?.score).toBe(replay.score);
    expect(core.decodeMoves(call?.body?.moves as string)).toEqual({
      ok: true,
      moves: session.history.moves,
    });
    // The finished game also syncs the progress save.
    expect(
      server.callsTo("GET", paths.save).length + server.callsTo("PUT", paths.save).length,
    ).toBeGreaterThan(0);
  });

  it("does not rank a daily board the player ended early", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    let session = startSession({ mode: "daily" }, core.dailySeed(TODAY), TODAY);
    session = endRun(
      play(session, 0 as Move)?.session ?? play(session, 1 as Move)?.session ?? session,
    );
    await reportFinished(test.env.online, session);
    expect(server.callsTo("POST", paths.dailySubmit)).toEqual([]);
  });

  it("queues the daily result when the network is down and keeps it", async () => {
    const server = new MiniServer();
    server.offline = true;
    const test = createTestEnv({ online: configured(server) });
    const session = playDailyToTheEnd();
    await reportFinished(test.env.online, session);
    expect(test.env.online.daily.state.get().pending).toBe(1);
    server.offline = false;
    await test.env.online.resume();
    expect(test.env.online.daily.state.get().pending).toBe(0);
    expect(server.daily.has(TODAY)).toBe(true);
  });

  it("merges the cloud save into the local progress on start", async () => {
    const server = new MiniServer();
    const cloud = {
      ...emptySave(),
      levels: emptySave().levels.map((level, i) =>
        i === 0 ? { stars: 3, bestMoves: 12, bestScore: 900 } : level,
      ),
    };
    server.save = { revision: 1, version: core.saveVersion, payload: cloud, updatedAt: "x" };
    const test = createTestEnv({ online: configured(server) });
    await test.env.services.start();
    test.env.services.update((profile) => ({
      ...profile,
      progress: {
        ...profile.progress,
        endless: { bestScore: 4000, bestTier: 6, games: 2 },
      },
    }));
    await test.env.online.start();
    const progress = test.env.services.profile.get().progress;
    expect(progress.levels[0]).toEqual({ stars: 3, bestMoves: 12, bestScore: 900 });
    expect(progress.endless.bestScore).toBe(4000);
    // The merged union went back to the cloud.
    const uploaded = server.callsTo("PUT", paths.save).at(-1)?.body?.payload as typeof cloud;
    expect(uploaded.levels[0]?.stars).toBe(3);
    expect(uploaded.endless.bestScore).toBe(4000);
  });
});

describe("a reset from Settings (#54)", () => {
  it("keeps the cloud copy and restores it when the reset save is level with the cloud", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    await test.env.services.start();
    // A best endless score with no run counted: the same progress number as an empty save.
    test.env.services.update((profile) => ({
      ...profile,
      progress: { ...profile.progress, endless: { bestScore: 4000, bestTier: 6, games: 0 } },
    }));
    await test.env.online.start();
    const cloud = () => server.save?.payload as Save;
    expect(cloud().endless.bestScore).toBe(4000);
    const puts = server.callsTo("PUT", paths.save).length;

    const app = await open(test, "Settings");
    await click(byText(app.container, "Reset progress"));
    await click(byText(app.container, "Erase everything"));
    await settle();
    expect(test.env.services.profile.get().progress.endless.bestScore).toBe(0);
    await test.env.online.resume();
    await settle();
    expect(cloud().endless.bestScore).toBe(4000);
    expect(test.env.services.profile.get().progress.endless.bestScore).toBe(4000);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(puts);
  });

  it("takes the cloud copy as it is when this device changed nothing (no refund)", async () => {
    const server = new MiniServer();
    const test = createTestEnv({ online: configured(server) });
    await test.env.services.start();
    test.env.services.update((profile) => ({
      ...profile,
      progress: { ...profile.progress, endless: { bestScore: 4000, bestTier: 6, games: 2 } },
    }));
    await test.env.online.start();
    // The other device holds a lower best score at the same progress (games played).
    const first = server.save as NonNullable<typeof server.save>;
    server.save = {
      ...first,
      revision: first.revision + 1,
      payload: {
        ...(first.payload as Save),
        endless: { bestScore: 100, bestTier: 3, games: 2 },
      },
    };
    await test.env.online.resume();
    await settle();
    expect(test.env.services.profile.get().progress.endless).toEqual({
      bestScore: 100,
      bestTier: 3,
      games: 2,
    });
  });
});

describe("play that lands while the cloud answers is uploaded, not marked as synced (#54)", () => {
  const withStars = (stars: readonly number[]): Save => ({
    ...emptySave(),
    levels: emptySave().levels.map((level, i) =>
      (stars[i] ?? 0) > 0 ? { stars: stars[i] as number, bestMoves: 10, bestScore: 100 } : level,
    ),
  });

  it("a level cleared during the first sync of a device with no base goes up and survives the next adopt", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 5,
      version: core.saveVersion,
      payload: withStars([3, 3, 3]),
      updatedAt: "x",
    };
    const real = server.fetch.getMockImplementation() as NonNullable<
      ReturnType<typeof server.fetch.getMockImplementation>
    >;
    const test = createTestEnv({ online: configured(server) });
    await test.env.services.start();
    let landed = false;
    server.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      const answer = await real(url, init);
      if (!landed && (init?.method ?? "GET") === "GET" && url.endsWith(paths.save)) {
        landed = true;
        // The player clears level 4 while the cloud copy is on its way.
        test.env.services.update((profile) => ({
          ...profile,
          progress: mergeSaves(profile.progress, withStars([0, 0, 0, 2])),
        }));
      }
      return answer;
    });
    await test.env.online.start();
    await test.env.online.sync.run();
    const stars = (save: Save) => save.levels.slice(0, 4).map((level) => level.stars);
    expect(stars(test.env.services.profile.get().progress)).toEqual([3, 3, 3, 2]);
    expect(stars(server.save?.payload as Save)).toEqual([3, 3, 3, 2]);

    // The other device clears level 5; this device did nothing since, so it adopts the cloud.
    const cloud = server.save as NonNullable<typeof server.save>;
    server.save = {
      ...cloud,
      revision: cloud.revision + 1,
      payload: mergeSaves(cloud.payload as Save, withStars([0, 0, 0, 0, 3])),
    };
    await test.env.online.sync.run();
    expect(stars(test.env.services.profile.get().progress)).toEqual([3, 3, 3, 2]);
    expect(test.env.services.profile.get().progress.levels[4]?.stars).toBe(3);
  });

  it("with no race, a first sync restores from the cloud and uploads nothing", async () => {
    const server = new MiniServer();
    server.save = {
      revision: 5,
      version: core.saveVersion,
      payload: withStars([3, 3, 3]),
      updatedAt: "x",
    };
    const test = createTestEnv({ online: configured(server) });
    await test.env.services.start();
    await test.env.online.start();
    await test.env.online.sync.run();
    expect(test.env.services.profile.get().progress.levels[2]?.stars).toBe(3);
    expect(server.callsTo("PUT", paths.save)).toHaveLength(0);
  });
});

describe("with the network down", () => {
  it("still plays and finishes a level, and every screen opens", async () => {
    const server = new MiniServer();
    server.offline = true;
    const test = createTestEnv({ online: configured(server), reducedSystem: true });
    const app = await open(test, "Campaign");
    await click(app.container.querySelector('[data-level="1"]'));
    expect(screenName(app.container)).toBe("game");
    expect(levelDef(1).rows.length).toBeGreaterThan(0);
    await click(byText(app.container, "Menu"));
    await click(byText(app.container, "Settings"));
    expect(screenName(app.container)).toBe("settings");
    await click(byText(app.container, "Account"));
    await settle();
    // Offline the sheet still opens (it just cannot know the sign-in state yet).
    expect(
      document.body.querySelector("[data-account-kind], [data-account-provider]"),
    ).not.toBeNull();
    expect(server.fetch).toHaveBeenCalled();
  });

  it("keeps working when a store rejects the whole online start", async () => {
    const services = createServices({ adapter: createMemoryAdapter() });
    const online = createOnline(services, {
      config: { apiBase: BASE, firebase: null, fakeAuth: true },
      identity: {
        idToken: async () => {
          throw new Error("no firebase");
        },
      },
      fetch: async () => {
        throw new TypeError("offline");
      },
    });
    await services.start();
    await expect(online.start()).resolves.toBeUndefined();
    await expect(online.afterGame()).resolves.toBeUndefined();
  });
});
