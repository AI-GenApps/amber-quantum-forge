import { describe, expect, it } from "vitest";
import { OUTBOX_KEY } from "../../src/online/outbox";
import { TODAY, YESTERDAY } from "./backend";
import { dailyWin, makeRig, type Rig, restartRig } from "./fixtures";

const results = (rig: Rig) =>
  rig.backend.calls.filter((call) => call.method === "POST" && call.path.endsWith("/daily/result"));

const win = (variant: "klondike" | "spider" | "freecell", date = TODAY, timeMs = 300_000) => {
  const { moves } = dailyWin(variant, date);
  return { date, variant, moves, timeMs };
};

const online = async (): Promise<Rig> => {
  const rig = await makeRig();
  await rig.online.account.enable();
  return rig;
};

describe("daily results", () => {
  it("sends the encoded move list and shows the rank", async () => {
    const rig = await online();
    await rig.online.outbox.submit(win("klondike"));
    expect(results(rig)).toHaveLength(1);
    const body = results(rig)[0]?.body as Record<string, unknown>;
    expect(body).toMatchObject({ date: TODAY, variant: "klondike", timeMs: 300_000 });
    expect(typeof body.moves).toBe("string");
    expect(body).not.toHaveProperty("seed");
    const state = rig.online.outbox.state.get();
    expect(state.queued).toEqual([]);
    expect(state.sent[`${TODAY}|klondike`]?.rank).toBe(1);
  });

  it("queues a result while offline, keeps it across a restart and sends it later", async () => {
    const rig = await online();
    rig.backend.down = true;
    await rig.online.outbox.submit(win("freecell"));
    expect(rig.online.outbox.state.get().queued).toHaveLength(1);
    expect(rig.online.outbox.state.get().phase).toBe("offline");
    expect(await rig.storage.get(OUTBOX_KEY)).toContain("freecell");

    const restarted = await restartRig(rig);
    await restarted.online.start();
    expect(restarted.online.outbox.state.get().queued).toHaveLength(1);

    restarted.backend.down = false;
    await restarted.online.outbox.flush();
    expect(restarted.online.outbox.state.get().queued).toEqual([]);
    expect(restarted.backend.results).toHaveLength(1);
  });

  it("retries on its own with growing delays after a network failure", async () => {
    const rig = await online();
    rig.backend.down = true;
    await rig.online.outbox.submit(win("klondike"));
    expect(rig.scheduled).toHaveLength(1);
    const first = rig.scheduled[0]?.delayMs ?? 0;
    rig.backend.down = false;
    rig.backend.down = true;
    rig.scheduled[0]?.run();
    await rig.online.outbox.flush();
    expect(rig.scheduled.at(-1)?.delayMs).toBeGreaterThan(first);
    rig.backend.down = false;
    await rig.online.outbox.flush();
    expect(rig.online.outbox.state.get().queued).toEqual([]);
  });

  it("keeps the result through a server error and sends it on the next try", async () => {
    const rig = await online();
    rig.backend.failNext = 503;
    await rig.online.outbox.submit(win("klondike"));
    expect(rig.online.outbox.state.get()).toMatchObject({ phase: "error" });
    expect(rig.online.outbox.state.get().queued).toHaveLength(1);
    await rig.online.outbox.flush();
    expect(rig.online.outbox.state.get().queued).toEqual([]);
  });

  it("treats a duplicate (409) as sent and keeps the stored rank", async () => {
    const rig = await online();
    await rig.online.outbox.submit(win("klondike"));
    const again = await restartRig(rig);
    await again.online.start();
    await again.online.outbox.hydrate();
    // A device that lost its bookkeeping sends the same win again; the server says it has it.
    again.online.outbox.state.set({ queued: [], sent: {}, phase: "idle", errorCode: null });
    await again.online.outbox.submit(win("klondike"));
    expect(again.online.outbox.state.get().queued).toEqual([]);
    expect(again.online.outbox.state.get().sent[`${TODAY}|klondike`]?.rank).toBe(1);
    expect(rig.backend.results).toHaveLength(1);
  });

  it("does not send a replay of a deal it already sent", async () => {
    const rig = await online();
    await rig.online.outbox.submit(win("klondike"));
    await rig.online.outbox.submit(win("klondike"));
    expect(results(rig)).toHaveLength(1);
  });

  it("drops a result the server will never take, without retrying", async () => {
    const rig = await online();
    const bad = { ...win("klondike"), moves: "AAA" };
    await rig.online.outbox.submit(bad);
    expect(rig.online.outbox.state.get().queued).toEqual([]);
    expect(rig.scheduled).toHaveLength(0);
    expect(rig.backend.results).toHaveLength(0);
  });

  it("accepts yesterday's deal but never queues anything older", async () => {
    const rig = await online();
    await rig.online.outbox.submit(win("spider", YESTERDAY));
    expect(rig.backend.results).toHaveLength(1);
    await rig.online.outbox.submit(win("spider", "2026-12-10"));
    expect(results(rig)).toHaveLength(1);
    expect(rig.online.outbox.state.get().queued).toEqual([]);
  });

  it("drops a queued result once it is too old to send", async () => {
    const rig = await online();
    rig.backend.down = true;
    await rig.online.outbox.submit(win("klondike"));
    rig.backend.down = false;
    rig.backend.now += 2 * 86_400_000;
    await rig.online.outbox.flush();
    expect(rig.online.outbox.state.get().queued).toEqual([]);
    expect(rig.backend.results).toHaveLength(0);
  });

  it("sends several variants in one pass, in order", async () => {
    const rig = await online();
    rig.backend.down = true;
    await rig.online.outbox.submit(win("klondike"));
    await rig.online.outbox.submit(win("spider"));
    await rig.online.outbox.submit(win("freecell"));
    rig.backend.down = false;
    await rig.online.outbox.flush();
    expect(results(rig).map((call) => (call.body as { variant: string }).variant)).toEqual([
      "klondike",
      "spider",
      "freecell",
    ]);
  });

  it("sends nothing while online features are off, and forgets on sign out", async () => {
    const off = await makeRig();
    await off.online.outbox.submit(win("klondike"));
    expect(off.backend.calls).toEqual([]);
    const rig = await online();
    rig.backend.down = true;
    await rig.online.outbox.submit(win("klondike"));
    await rig.online.account.signOut();
    expect(rig.online.outbox.state.get().queued).toEqual([]);
    expect(await rig.storage.get(OUTBOX_KEY)).toBeNull();
  });
});

describe("a won game reaches the leaderboard", () => {
  it("submits a certified daily win and syncs the save", async () => {
    const rig = await online();
    const { daily, line, moves } = dailyWin("klondike", TODAY);
    rig.online.gameWon({
      date: TODAY,
      variant: "klondike",
      moves,
      moveCount: line.length,
      seconds: 200,
      seed: daily.deal.seed,
      optionsKey: "klondike-d1",
    });
    await rig.online.outbox.flush();
    await rig.online.sync.sync("game");
    expect(rig.backend.results).toHaveLength(1);
    expect(rig.backend.results[0]?.timeMs).toBe(200_000);
    const board = await rig.online.leaderboard("klondike", TODAY);
    expect(board.board.you?.rank).toBe(1);
    expect(board.board.total).toBe(1);
  });

  it("raises a too-fast time to the server's plausibility floor", async () => {
    const rig = await online();
    const { daily, line, moves } = dailyWin("klondike", TODAY);
    rig.online.gameWon({
      date: TODAY,
      variant: "klondike",
      moves,
      moveCount: line.length,
      seconds: 1,
      seed: daily.deal.seed,
      optionsKey: "klondike-d1",
    });
    await rig.online.outbox.flush();
    expect(rig.backend.results[0]?.timeMs).toBeGreaterThanOrEqual(line.length * 50);
  });

  it("ignores free play and a deal that is not the daily one", async () => {
    const rig = await online();
    const { daily, moves, line } = dailyWin("klondike", TODAY);
    rig.online.gameWon(null);
    rig.online.gameWon({
      date: TODAY,
      variant: "klondike",
      moves,
      moveCount: line.length,
      seconds: 100,
      seed: daily.deal.seed + 1,
      optionsKey: "klondike-d1",
    });
    await rig.online.outbox.flush();
    expect(rig.backend.results).toHaveLength(0);
  });

  it("shows the top list, your own rank outside it and falls back offline", async () => {
    const rig = await online();
    const { moves } = dailyWin("klondike", TODAY);
    for (let index = 0; index < 25; index++) {
      rig.backend.names.set(`other-${index}`, `Rival ${index}`);
      rig.backend.results.push({
        uid: `other-${index}`,
        date: TODAY,
        variant: "klondike",
        moves: 50 + index,
        timeMs: 100_000,
        score: 0,
        at: index,
      });
    }
    await rig.online.outbox.submit({ date: TODAY, variant: "klondike", moves, timeMs: 400_000 });
    const view = await rig.online.leaderboard("klondike", TODAY);
    expect(view.board.entries).toHaveLength(20);
    expect(view.board.total).toBe(26);
    expect(view.board.you?.you).toBe(true);
    expect(view.board.you?.rank).toBeGreaterThan(20);
    rig.backend.down = true;
    const stale = await rig.online.leaderboard("klondike", TODAY);
    expect(stale.stale).toBe(true);
    expect(stale.board.entries).toHaveLength(20);
    await expect(rig.online.leaderboard("spider", TODAY)).rejects.toMatchObject({
      isNetwork: true,
    });
  });
});
