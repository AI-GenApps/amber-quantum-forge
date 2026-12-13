import { dailyPosition, GENERATOR_VERSION } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { createChessStore } from "../../src/save/store";
import type { PendingSubmission } from "../../src/save/training-types";
import { createTrainingSync, isoDate } from "../../src/training/sync";
import { createWorld, type World } from "./world";

const submission = (date: string, durationMs = 30_000): PendingSubmission => ({
  date,
  placement: dailyPosition(isoDate(date) ?? "").fen.split(" ")[0] ?? "",
  durationMs,
  generatorVersion: GENERATOR_VERSION,
});

const setup = (queue: PendingSubmission[], configured = true) => {
  const world: World = createWorld();
  const store = createChessStore(createMemoryAdapter());
  store.update((save) => ({
    ...save,
    training: {
      ...save.training,
      daily: { ...save.training.daily, pendingSubmissions: queue },
    },
  }));
  const sync = createTrainingSync({ store, api: world.api, configured });
  const queued = () => store.get().training.daily.pendingSubmissions.map((entry) => entry.date);
  return { world, store, sync, queued };
};

describe("daily upload queue", () => {
  it("uploads the queue oldest first and empties it", async () => {
    const t = setup([submission("20261209"), submission("20261210")]);
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
    expect(t.world.posts.map((post) => post.date)).toEqual(["2026-12-09", "2026-12-10"]);
    expect(t.sync.state.get().phase).toBe("idle");
    expect(t.sync.state.get().results["20261210"]?.rank).toBe(1);
    // The server scored the placement itself: a perfect copy of the target.
    expect(t.world.boards.get("2026-12-10")?.[0]?.accuracy).toBe(100);
  });

  it("does nothing, and starts no session, when nothing is queued", async () => {
    const t = setup([]);
    await t.sync.flush();
    expect(t.world.requests).toEqual([]);
    expect(t.sync.state.get().phase).toBe("idle");
  });

  it("drops an entry the server already scored and keeps the server's result", async () => {
    const t = setup([submission("20261210")]);
    t.world.add("2026-12-10", [{ uid: "u-me", nickname: "me", accuracy: 64, durationMs: 41_000 }]);
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
    expect(t.sync.state.get().results["20261210"]).toMatchObject({ accuracy: 64, rank: 1 });
    expect(t.sync.state.get().phase).toBe("idle");
  });

  it("keeps the queue while offline and sends it on the next try", async () => {
    const t = setup([submission("20261210")]);
    t.world.offline = true;
    await t.sync.flush();
    expect(t.queued()).toEqual(["20261210"]);
    expect(t.sync.state.get().phase).toBe("offline");
    t.world.offline = false;
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
    expect(t.sync.state.get().phase).toBe("idle");
    expect(t.world.posts).toHaveLength(1);
  });

  it("skips the network when the device says it is offline or the build has no backend", async () => {
    const t = setup([submission("20261210")], false);
    await t.sync.flush();
    expect(t.sync.state.get().phase).toBe("offline");
    expect(t.world.requests).toEqual([]);
    expect(t.queued()).toEqual(["20261210"]);
    const hinted = setup([submission("20261210")]);
    const sync = createTrainingSync({
      store: hinted.store,
      api: hinted.world.api,
      configured: true,
      isOffline: () => true,
    });
    await sync.flush();
    expect(sync.state.get().phase).toBe("offline");
    expect(hinted.world.requests).toEqual([]);
  });

  it("keeps entries and stops at a server error, then recovers", async () => {
    const t = setup([submission("20261209"), submission("20261210")]);
    t.world.script.set("POST daily", [
      { status: 503, body: { error: { code: "chess_unavailable" } } },
    ]);
    await t.sync.flush();
    expect(t.queued()).toEqual(["20261209", "20261210"]);
    expect(t.sync.state.get().phase).toBe("error");
    expect(t.world.posts).toHaveLength(0);
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
  });

  it("drops an entry the server will never accept and goes on with the next", async () => {
    const t = setup([submission("20261201"), submission("20261210")]);
    t.world.script.set("POST daily", [
      { status: 400, body: { error: { code: "chess_invalid_request", message: "too old" } } },
    ]);
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
    expect(t.world.posts.map((post) => post.date)).toEqual(["2026-12-10"]);
    expect(t.sync.state.get().phase).toBe("idle");
  });

  it("drops a generator mismatch but keeps the entry on 401, 404 and 429", async () => {
    const mismatch = setup([submission("20261210")]);
    mismatch.world.script.set("POST daily", [
      { status: 409, body: { error: { code: "generator_mismatch" } } },
    ]);
    await mismatch.sync.flush();
    expect(mismatch.queued()).toEqual([]);
    for (const status of [401, 404, 429]) {
      const t = setup([submission("20261210")]);
      // A 401 is answered twice: the renewed session is refused as well.
      t.world.script.set("POST daily", [{ status }, { status }]);
      await t.sync.flush();
      expect(t.queued(), String(status)).toEqual(["20261210"]);
    }
  });

  it("drops a queue key that is not a date", async () => {
    const t = setup([{ ...submission("20261210"), date: "junk" }]);
    await t.sync.flush();
    expect(t.queued()).toEqual([]);
    expect(t.world.posts).toEqual([]);
  });

  it("runs one upload at a time", async () => {
    const t = setup([submission("20261210")]);
    await Promise.all([t.sync.flush(), t.sync.flush(), t.sync.flush()]);
    expect(t.world.posts).toHaveLength(1);
  });
});
