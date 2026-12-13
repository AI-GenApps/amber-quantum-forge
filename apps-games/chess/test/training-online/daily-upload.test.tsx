import { dailyPosition } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { click, flush, type Mounted, removeAnimate } from "../helpers/env";
import { openRun, rebuild, submit, targetSquares, toReconstruct } from "../training-ui/helpers";
import { createWorld, type World } from "./world";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const playDaily = async (world: World) => {
  const opened = await openRun({ mode: "daily" }, { online: world.online });
  mounted = opened.mounted;
  const { root, test } = opened;
  await toReconstruct(root);
  await test.time.advance(12_000);
  await rebuild(root, targetSquares(dailyPosition("20261210").fen));
  await submit(root);
  await flush(12);
  return { root, test };
};

const status = (root: HTMLElement) =>
  root.querySelector("[data-upload-status]")?.getAttribute("data-upload-status");

const queued = (test: Awaited<ReturnType<typeof playDaily>>["test"]) =>
  test.env.services.store.get().training.daily.pendingSubmissions;

describe("a scored Daily goes to the leaderboard", () => {
  it("uploads right after the result and shows the rank", async () => {
    const world = createWorld();
    const { root, test } = await playDaily(world);
    expect(status(root)).toBe("done");
    expect(root.querySelector("[data-upload-status]")?.textContent).toContain("rank 1");
    expect(queued(test)).toEqual([]);
    expect(world.posts).toHaveLength(1);
    expect(world.posts[0]).toMatchObject({ date: "2026-12-10", durationMs: 12_000 });
    // The local result stays: the app never waits for the server to show the score.
    expect(test.env.services.store.get().training.daily.results["20261210"]?.accuracy).toBe(100);
    expect(root.querySelector("[data-accuracy-value]")?.textContent).toBe("100%");
  });

  it("queues the result offline, says so, and uploads it when the app resumes", async () => {
    const world = createWorld();
    world.offline = true;
    const { root, test } = await playDaily(world);
    expect(status(root)).toBe("queued");
    expect(root.querySelector("[data-upload-status]")?.textContent).toBe(
      "Will upload when you're online",
    );
    expect(queued(test)).toHaveLength(1);
    // Play was never blocked: the score is on screen and saved.
    expect(root.querySelector("[data-accuracy-value]")?.textContent).toBe("100%");

    world.offline = false;
    test.lifecycle.resume();
    await flush(12);
    expect(queued(test)).toEqual([]);
    expect(status(root)).toBe("done");
    expect(world.posts).toHaveLength(1);
  });

  it("keeps the result and retries after a server error", async () => {
    const world = createWorld();
    world.script.set("POST daily", [
      { status: 503, body: { error: { code: "chess_unavailable" } } },
    ]);
    const { root, test } = await playDaily(world);
    expect(status(root)).toBe("retry");
    expect(queued(test)).toHaveLength(1);
    test.lifecycle.resume();
    await flush(12);
    expect(queued(test)).toEqual([]);
    expect(status(root)).toBe("done");
  });

  it("drops the entry on 409 and shows the server's rank", async () => {
    const world = createWorld();
    world.add("2026-12-10", [
      { uid: "u-me", nickname: "player1234", accuracy: 55, durationMs: 31_000 },
      { uid: "u-x", nickname: "ada", accuracy: 99, durationMs: 22_000 },
    ]);
    const { root, test } = await playDaily(world);
    expect(queued(test)).toEqual([]);
    expect(status(root)).toBe("done");
    expect(root.querySelector("[data-upload-status]")?.textContent).toContain("rank 2");
    expect(world.posts).toHaveLength(0);
  });

  it("leads to the leaderboard from the result, replacing the run so Back returns to the hub", async () => {
    const world = createWorld();
    const { root, test } = await playDaily(world);
    const open = Array.from(root.querySelectorAll("button")).find(
      (button) => button.textContent === "Leaderboard",
    );
    expect(open).toBeDefined();
    await click(open ?? null);
    expect(test.router.current.name).toBe("trainingLeaderboard");
    expect(test.router.stack.some((entry) => entry.name === "trainingRun")).toBe(false);
  });

  it("does not offer the leaderboard button after a Classic round", async () => {
    const world = createWorld();
    const opened = await openRun({ mode: "classic", tier: "easy" }, { online: world.online });
    mounted = opened.mounted;
    await toReconstruct(opened.root);
    await submit(opened.root);
    expect(
      Array.from(opened.root.querySelectorAll("button")).some(
        (b) => b.textContent === "Leaderboard",
      ),
    ).toBe(false);
    expect(world.requests).toEqual([]);
  });
});
