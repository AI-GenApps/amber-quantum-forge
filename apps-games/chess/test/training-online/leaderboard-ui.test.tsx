import { afterEach, describe, expect, it } from "vitest";
import { TrainingLeaderboardScreen } from "../../src/training/TrainingLeaderboardScreen";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  mountWithEnv,
  removeAnimate,
  type TestEnvOptions,
} from "../helpers/env";
import { createWorld, type Stored, type World } from "./world";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const others = (count: number, accuracy = 90): Stored[] =>
  Array.from({ length: count }, (_, index) => ({
    uid: `u-${index}`,
    nickname: `rival${index + 1}`,
    accuracy: accuracy - (index % 5),
    durationMs: 20_000 + index * 1_000,
  }));

const me = (accuracy: number, durationMs = 40_000): Stored => ({
  uid: "u-me",
  nickname: "player1234",
  accuracy,
  durationMs,
});

const open = async (world: World, options: TestEnvOptions = {}) => {
  const test = await createTestEnv({ online: world.online, ...options });
  mounted = await mountWithEnv(test.env, <TrainingLeaderboardScreen />);
  await flush(12);
  return { test, root: mounted.container };
};

const rows = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>("[data-lb-row]"), (row) => ({
    rank: row.getAttribute("data-lb-row"),
    text: row.textContent ?? "",
    you: row.getAttribute("data-you") === "true",
    pinned: row.getAttribute("data-pinned") === "true",
  }));

describe("leaderboard screen", () => {
  it("lists today's players with rank, username, accuracy and time, and marks the player", async () => {
    const world = createWorld();
    world.add("2026-12-10", [...others(3), me(70, 65_000)]);
    const { root } = await open(world);
    const list = rows(root);
    expect(list.map((row) => row.rank)).toEqual(["1", "2", "3", "4"]);
    expect(list[0]?.text).toContain("rival1");
    expect(list[0]?.text).toContain("90%");
    expect(list[0]?.text).toContain("20s");
    expect(list[3]?.text).toContain("player1234");
    expect(list[3]?.text).toContain("1m 05s");
    expect(list[3]?.text).toContain("You");
    expect(list.filter((row) => row.you)).toHaveLength(1);
    expect(root.querySelector("[data-pinned]")).toBeNull();
    expect(world.requests.at(-1)).toBe(
      "GET /api/games/chess/training/daily/2026-12-10/leaderboard?limit=50",
    );
    expect(root.querySelector('[data-screen="trainingLeaderboard"]')).not.toBeNull();
  });

  it("pins the player's own row under the top 50 when they rank lower", async () => {
    const world = createWorld();
    world.add("2026-12-10", [...others(60), me(40)]);
    const { root } = await open(world);
    const list = rows(root);
    expect(list).toHaveLength(51);
    expect(list.filter((row) => row.you)).toHaveLength(1);
    const pinned = list.find((row) => row.pinned);
    expect(pinned?.rank).toBe("61");
    expect(pinned?.text).toContain("40%");
    expect(pinned?.text).toContain("You");
    // The row has no username of its own, so it takes the one on the profile.
    expect(pinned?.text).toContain("player1234");
    expect(root.querySelector("tfoot [data-pinned]")).not.toBeNull();
    expect(root.querySelector("tbody [data-lb-row='50']")).not.toBeNull();
  });

  it("switches to yesterday, which has its own board and empty state", async () => {
    const world = createWorld();
    world.add("2026-12-10", others(2));
    world.add("2026-12-09", others(1));
    const { root } = await open(world);
    expect(rows(root)).toHaveLength(2);
    await click(root.querySelector('[role="tab"][aria-selected="false"]'));
    await flush(12);
    expect(root.querySelector("[data-lb-day]")?.getAttribute("data-lb-day")).toBe("yesterday");
    expect(rows(root)).toHaveLength(1);
    expect(world.requests.at(-1)).toContain("/2026-12-09/leaderboard");

    const empty = createWorld();
    const second = await open(empty);
    await click(second.root.querySelector('[role="tab"][aria-selected="false"]'));
    await flush(12);
    expect(second.root.querySelector('[data-lb-state="empty"]')?.textContent).toContain(
      "Nobody scored yesterday",
    );
  });

  it("shows the empty state and the way to play today when nobody has scored", async () => {
    const world = createWorld();
    const { root, test } = await open(world);
    expect(root.querySelector('[data-lb-state="empty"]')?.textContent).toContain("Be the first");
    await click(byText(root, "button", "Play today's challenge"));
    expect(test.router.current.name).toBe("trainingRun");
  });

  it("says it is loading until the board arrives", async () => {
    const world = createWorld();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const real = world.fetch.getMockImplementation();
    world.fetch.mockImplementation(async (input, init) => {
      if (String(input).includes("/leaderboard")) await gate;
      return real ? real(input, init) : new Response("{}");
    });
    const { root } = await open(world);
    expect(root.querySelector('[data-lb-state="loading"]')).not.toBeNull();
    release();
    await flush(12);
    expect(root.querySelector('[data-lb-state="loading"]')).toBeNull();
    expect(root.querySelector('[data-lb-state="empty"]')).not.toBeNull();
  });

  it("shows a server problem with a retry that loads the board", async () => {
    const world = createWorld();
    world.add("2026-12-10", others(2));
    world.script.set("GET board", [
      { status: 503, body: { error: { code: "chess_unavailable" } } },
    ]);
    const { root } = await open(world);
    expect(root.querySelector('[data-lb-state="error"]')?.textContent).toContain(
      "could not be loaded",
    );
    await click(byText(root, "button", "Try again"));
    await flush(12);
    expect(rows(root)).toHaveLength(2);
    expect(root.querySelector('[data-lb-state="error"]')).toBeNull();
  });

  it("shows the offline state, then the board once the network is back", async () => {
    const world = createWorld();
    world.add("2026-12-10", others(2));
    world.offline = true;
    const { root } = await open(world);
    expect(root.querySelector('[data-lb-state="offline"]')?.textContent).toContain(
      "You're offline",
    );
    world.offline = false;
    await click(byText(root, "button", "Try again"));
    await flush(12);
    expect(rows(root)).toHaveLength(2);
  });

  it("is honest when the build has no backend, and never touches the network", async () => {
    const test = await createTestEnv();
    mounted = await mountWithEnv(test.env, <TrainingLeaderboardScreen />);
    await flush(12);
    expect(mounted.container.querySelector('[data-lb-state="unavailable"]')).not.toBeNull();
  });

  it("sends a waiting result first, so the player's own row is on the board they open", async () => {
    const world = createWorld();
    world.add("2026-12-10", others(2));
    const { dailyPosition, GENERATOR_VERSION } = await import("@web-games/chess-core");
    const placement = dailyPosition("20261210").fen.split(" ")[0] ?? "";
    const { root, test } = await open(world, {
      save: (base) => ({
        ...base,
        training: {
          ...base.training,
          daily: {
            lastPlayedDate: "20261210",
            streak: 1,
            results: { "20261210": { accuracy: 100, durationMs: 30_000 } },
            pendingSubmissions: [
              {
                date: "20261210",
                placement,
                durationMs: 30_000,
                generatorVersion: GENERATOR_VERSION,
              },
            ],
          },
        },
      }),
    });
    const kinds = world.requests.map((request) => request.split(" ")[0]);
    expect(kinds.lastIndexOf("POST")).toBeLessThan(kinds.lastIndexOf("GET"));
    const own = rows(root).find((row) => row.you);
    expect(own?.rank).toBe("1");
    expect(own?.text).toContain("100%");
    expect(test.env.services.store.get().training.daily.pendingSubmissions).toEqual([]);
    // Played today, so no prompt to play.
    expect(byText(root, "button", "Play today's challenge")).toBeNull();
  });

  it("opens from the Daily card on the hub", async () => {
    const test = await createTestEnv({ route: { name: "training" } });
    mounted = await mountApp(test.env);
    const slot = mounted.container.querySelector<HTMLElement>('[data-slot="daily-leaderboard"]');
    expect(slot?.hidden).toBe(false);
    await click(slot?.querySelector("button") ?? null);
    expect(test.router.current.name).toBe("trainingLeaderboard");
  });
});
