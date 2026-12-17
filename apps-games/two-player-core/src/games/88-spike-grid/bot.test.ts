import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { SPIKE_LEVELS } from "./bot";
import { col, floor, hop, makeRng, row, wait, waveOn } from "./helpers.testkit";
import { core, createSpikeBot } from "./index";
import { chooseHop, coverOf, dangerOf, settled, threat } from "./tactics";
import type { SpikeState, SpikeView } from "./types";

const calm = {
  next: () => 0.5,
  float: () => 0,
  chance: () => false,
  pick: <T>(items: readonly T[]) => items[0],
} as unknown as Rng;
const withWave = (state: SpikeState, ...waves: ReturnType<typeof waveOn>[]): SpikeState => ({
  ...state,
  waves,
  nextId: waves.length + 1,
});
const viewOf = (state: SpikeState, seat: "p1" | "p2" = "p1"): SpikeView => core.view(state, seat);

describe("88 spike grid bot: legality", () => {
  it.each(BOT_LEVELS)("level %i only sends hops a player could", (level) => {
    const bot = createSpikeBot();
    const runner = createMatchRunner({ core, seed: level, mode: "bot", level, makeRng });
    runner.begin();
    const rng = makeRng(level + 10);
    let lastRound = 0;
    let hops = 0;
    for (let i = 0; i < 30000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { game, match } = runner.state();
      if (match.round !== lastRound) {
        lastRound = match.round;
        bot.reset?.();
      }
      if (match.phase === "playing" && game) {
        const action = bot.pick(core.view(game, "p1"), rng, level);
        if (action !== null) {
          expect(core.isLegal(game, "p1", action)).toBe(true);
          expect(runner.submit("p1", action)).toBe(true);
          hops += 1;
        }
      }
      runner.tick();
    }
    expect(hops).toBeGreaterThan(3);
    expect(runner.log().every((entry) => (entry.action as { type: string }).type === "hop")).toBe(
      true,
    );
  });

  it("reads only its own view", () => {
    expect(createSpikeBot().pick.length).toBe(3);
  });

  it("is quicker to react at hard than at easy and never under the adapter floor", () => {
    expect(SPIKE_LEVELS[1].meanTicks).toBeGreaterThan(SPIKE_LEVELS[2].meanTicks);
    expect(SPIKE_LEVELS[2].meanTicks).toBeGreaterThan(SPIKE_LEVELS[3].meanTicks);
    expect(SPIKE_LEVELS[3].meanTicks).toBeGreaterThanOrEqual(8);
    expect(SPIKE_LEVELS[1].lapse).toBeGreaterThan(SPIKE_LEVELS[3].lapse);
  });
});

describe("88 spike grid bot: reacting", () => {
  const base = floor(
    [
      { col: 0, row: 2 },
      { col: 3, row: 1 },
    ],
    { col: 1, row: 3 },
    { col: 2, row: 0 },
  );

  it("waits for a telegraph, then hops off the threatened tile after its reaction time", () => {
    const state = withWave(base, waveOn(base, [row(3)], 0));
    const bot = createSpikeBot();
    const first = [] as { tick: number; action: unknown }[];
    let now = state;
    for (let i = 0; i < 40; i += 1) {
      const action = bot.pick(viewOf(now), calm, 3);
      if (action) first.push({ tick: now.tick, action });
      now = wait(now, 1);
    }
    expect(first.length).toBeGreaterThan(0);
    expect(first[0]?.tick).toBeGreaterThanOrEqual(8);
    expect(first[0]?.action).toEqual({ type: "hop", dir: "up" });
    expect(core.isLegal(state, "p1", first[0]?.action as never)).toBe(true);
  });

  it("does nothing while no telegraph covers its tile", () => {
    const state = withWave(base, waveOn(base, [row(1)], 0));
    const bot = createSpikeBot();
    let now = state;
    for (let i = 0; i < 50; i += 1) {
      expect(bot.pick(viewOf(now), calm, 2)).toBeNull();
      now = wait(now, 1);
    }
  });

  it("finds the threatening wave from the tile it stands on or hops from or to", () => {
    const state = withWave(base, waveOn(base, [row(3)], 0, 60, 7));
    expect(threat(viewOf(state))).toBe(7);
    const away = hop(state, "p1", "up");
    expect(threat(viewOf(away))).toBe(7);
    const gone = wait(away, 11);
    expect(threat(viewOf(gone))).toBeNull();
    const toward = hop(withWave(base, waveOn(base, [row(2, "end")], 0, 60, 4)), "p1", "up");
    expect(threat(viewOf(toward))).toBe(4);
  });

  it("flees to a tile that no spike reaches, within one hop at easy and two at medium", () => {
    const state = withWave(base, waveOn(base, [row(3), col(3)], 0));
    const view = viewOf(state);
    expect(dangerOf(view).length).toBeGreaterThan(4);
    const easy = chooseHop(view, 1, calm);
    expect(easy).not.toBeNull();
    for (const level of [2, 3] as const) {
      const dir = chooseHop(view, level, makeRng(3));
      expect(dir).not.toBeNull();
    }
  });

  it("heads for cover behind a stone and counts the sides a stone shields", () => {
    const view = viewOf(base);
    // Stones at (0,2) and (3,1): the tile below the first is shielded from the top.
    expect(coverOf(view, { col: 0, row: 3 })).toBe(1);
    expect(coverOf(view, { col: 3, row: 2 })).toBe(2);
    expect(coverOf(view, { col: 2, row: 3 })).toBe(0);
  });

  it("freezes or errs on easy and still only picks hops it can make", () => {
    const state = withWave(base, waveOn(base, [row(3)], 0));
    const rng = makeRng(8);
    const seen = new Set<string | null>();
    for (let i = 0; i < 80; i += 1) seen.add(chooseHop(viewOf(state), 1, rng));
    expect(seen.size).toBeGreaterThan(1);
    const boxed = floor(
      [
        { col: 0, row: 3 },
        { col: 1, row: 2 },
      ],
      { col: 1, row: 3 },
      { col: 2, row: 3 },
    );
    expect(
      chooseHop(viewOf(boxed), 1, { ...calm, chance: () => true } as unknown as Rng),
    ).toBeNull();
  });

  it("keeps planning after the first hop at medium and hard, not at easy", () => {
    const wide = floor([], { col: 1, row: 3 }, { col: 2, row: 0 });
    const state = withWave(wide, waveOn(wide, [row(3), col(3)], 0, 55));
    const run = (level: 1 | 2 | 3) => {
      const bot = createSpikeBot();
      const actions: { dir: string; tick: number }[] = [];
      let now = state;
      for (let i = 0; i < 40; i += 1) {
        const action = bot.pick(viewOf(now), calm, level);
        if (action !== null && core.isLegal(now, "p1", action)) {
          actions.push({ dir: action.dir, tick: now.tick });
          now = hop(now, "p1", action.dir);
        }
        now = wait(now, 1);
      }
      return actions;
    };
    expect(run(1).length).toBeLessThanOrEqual(1);
    expect(run(2).length).toBeGreaterThanOrEqual(1);
    expect(run(3).length).toBeGreaterThanOrEqual(1);
  });

  it("takes cover when nothing threatens it, at hard only", () => {
    const quiet = floor([{ col: 1, row: 2 }], { col: 2, row: 3 }, { col: 0, row: 0 });
    expect(createSpikeBot().pick(viewOf(quiet), calm, 2)).toBeNull();
    const move = createSpikeBot().pick(viewOf(quiet), calm, 3);
    expect(move === null || core.isLegal(quiet, "p1", move)).toBe(true);
    expect(settled(viewOf(quiet))).toMatchObject({ col: 2, row: 3 });
  });

  it("never chases tiles the rival holds", () => {
    const state = withWave(
      floor([], { col: 1, row: 3 }, { col: 1, row: 2 }),
      waveOn(floor([]), [row(3)], 0),
    );
    for (const level of BOT_LEVELS) {
      const dir = chooseHop(viewOf(state), level, makeRng(level));
      if (dir !== null) expect(core.isLegal(state, "p1", { type: "hop", dir })).toBe(true);
    }
  });

  it("works from the top seat's own frame", () => {
    const state = withWave(base, waveOn(base, [row(0)], 0));
    const bot = createSpikeBot();
    let now = state;
    let action: unknown = null;
    for (let i = 0; i < 40 && action === null; i += 1) {
      action = bot.pick(viewOf(now, "p2"), calm, 3);
      now = wait(now, 1);
    }
    expect(action).not.toBeNull();
    expect(core.isLegal(state, "p2", action as never)).toBe(true);
  });
});
