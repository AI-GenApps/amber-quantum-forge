import { type DropFuseEvent, encodeMoves } from "@web-games/drop-fuse-core";
import * as kit from "@web-games/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBoardPlayer } from "../src/board/player";
import { chainBucket, resolveChain, trackChain } from "../src/game/chain";
import { dropInto, restoreRun, startRun, undoRun } from "../src/game/run";
import { byText, click, createTestEnv, type Mounted, mountHome, tapColumn } from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("chain recognition", () => {
  it("only recognises strict improvements over established chains", () => {
    expect(resolveChain(2, 0, 1).record).toBe(false);
    expect(resolveChain(4, 4, 2).record).toBe(false);
    expect(resolveChain(3, 0, 4).record).toBe(false);
    expect(resolveChain(4, 3, 2)).toEqual({ links: 4, previous: 3, record: true });
    expect(resolveChain(5, 3, 4)).toEqual({ links: 5, previous: 4, record: true });
    expect([0, 1, 2, 3, 4, 5, 39].map(chainBucket)).toEqual([
      "none",
      "none",
      "2",
      "3",
      "4",
      "5+",
      "5+",
    ]);
  });

  it("rebuilds the established chain baseline from committed moves", () => {
    let run = startRun("classic", 5);
    for (const column of "243521") run = dropInto(run, Number(column) - 1).run;
    expect(run.firstChain).toBe(2);
    expect(undoRun(run).firstChain).toBe(0);
    for (const column of "3445343224533311") run = dropInto(run, Number(column) - 1).run;
    const saved = restoreRun(run.mode, run.seed, null, encodeMoves(run.moves), run.session);
    expect(saved?.firstChain).toBe(2);
    expect(saved?.state.bestChain).toBe(3);
  });

  it("reports only multi-link moves and bounds the daily bucket", () => {
    const send = vi.spyOn(kit, "recordGameEvent");
    trackChain("daily", resolveChain(1, 0, 0));
    trackChain("daily", resolveChain(8, 2, 3));
    expect(send).toHaveBeenCalledExactlyOnceWith("chain_resolved", {
      mode: "daily",
      length_bucket: "5+",
    });
  });

  it("clears every old effect on the next play or undo, including a simultaneous win", () => {
    const player = createBoardPlayer({ reducedMotion: () => false });
    const events: DropFuseEvent[] = [{ type: "chain", links: 3, points: 15 }, { type: "win" }];
    player.play(events);
    player.skip();
    expect(player.view.get().fx.map(({ fx }) => fx.kind)).toEqual(["chain", "win"]);
    player.play([]);
    expect(player.view.get().fx).toHaveLength(0);
    player.play(events);
    player.reset([[], [], [], [], []]);
    expect(player.view.get().fx).toHaveLength(0);
    player.dispose();
  });

  it("shows a real record once with reduced motion and restores the previous high after undo", async () => {
    const send = vi.spyOn(kit, "recordGameEvent");
    const test = createTestEnv({ seed: 5, reducedMotion: true });
    mounted = await mountHome(test);
    const root = mounted.container;
    await click(byText(root, "button", "New game"));
    for (const column of "2435213445343224533311") {
      await tapColumn(root, Number(column) - 1);
    }
    expect(root.querySelector(".df-chain")?.textContent).toBe("New best×3");
    expect(root.querySelectorAll(".df-arc, .df-flare, .df-burst-ring")).toHaveLength(0);
    expect(root.querySelector("[data-live-region]")?.textContent).toContain(
      "New chain record of 3",
    );
    expect(send.mock.calls.filter(([name]) => name === "chain_record_shown")).toEqual([
      ["chain_record_shown", { mode: "classic", previous_length: 2, current_length: 3 }],
    ]);
    await click(root.querySelector(".df-undo"));
    expect(root.querySelector(".df-chain")?.textContent).toBe("Best chain×2");
    mounted.unmount();
    mounted = await mountHome(createTestEnv({ adapter: test.adapter, reducedMotion: true }));
    await click(byText(mounted.container, "button", "Continue"));
    expect(mounted.container.querySelector(".df-chain")?.textContent).toBe("Best chain×2");
    expect(send.mock.calls.filter(([name]) => name === "chain_record_shown")).toHaveLength(1);
  });

  it("reports the completed run and a deliberate replay with the same chain cohort", async () => {
    const send = vi.spyOn(kit, "recordGameEvent");
    mounted = await mountHome(createTestEnv({ seed: 5, reducedMotion: true }));
    const root = mounted.container;
    await click(byText(root, "button", "New game"));
    for (const column of "24352134453432245333112353234514534324133") {
      await tapColumn(root, Number(column) - 1);
    }
    expect(root.querySelector(".df-result-chain")?.textContent).toBe("4");
    await click(byText(root, "button", "Play again"));
    const cohort = { mode: "classic", best_chain: "4" };
    expect(send.mock.calls.filter(([name]) => name.startsWith("fuse_"))).toEqual([
      ["fuse_run_ended", cohort],
      ["fuse_replay_started", cohort],
    ]);
    expect(root.querySelector("[data-testid='score']")?.textContent).toBe("0");
  });
});
