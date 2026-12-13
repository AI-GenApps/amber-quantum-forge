import { describe, expect, it } from "vitest";
import { findGroups, resolve } from "../src/board";
import {
  applyMove,
  type FuseEvent,
  fusedTier,
  fusePoints,
  MAX_CHAIN,
  MAX_JUMP,
  MAX_TIER,
} from "../src/index";
import { stateWith } from "./helpers/play";

const fuses = (events: readonly { type: string }[]): FuseEvent[] =>
  events.filter((e): e is FuseEvent => e.type === "fuse");

describe("tier jumps and points", () => {
  it("jumps one tier per extra tile, capped at MAX_JUMP and MAX_TIER", () => {
    expect(MAX_JUMP).toBe(3);
    expect([2, 3, 4, 5, 9].map((n) => fusedTier(1, n))).toEqual([2, 3, 4, 4, 4]);
    expect(fusedTier(11, 4)).toBe(12);
    expect(fusedTier(MAX_TIER, 2)).toBe(MAX_TIER);
  });

  it("scores 2^tier times the link number", () => {
    expect(fusePoints(2, 1)).toBe(4);
    expect(fusePoints(5, 3)).toBe(96);
  });
});

describe("findGroups", () => {
  it("ignores single tiles and finds bent groups in scan order", () => {
    const groups = findGroups([[1, 2], [3, 2, 1], [1, 3], [], [5]]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual({
      tier: 2,
      cells: [
        { col: 0, row: 1 },
        { col: 1, row: 1 },
      ],
    });
    const bent = findGroups([[4, 4], [7, 4], [], [], []]);
    expect(bent[0]?.cells).toEqual([
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 },
    ]);
  });

  it("does not join tiles that only touch diagonally", () => {
    expect(findGroups([[1, 2], [2, 1], [], [], []]).length).toBe(0);
  });
});

describe("fusing", () => {
  it("fuses an equal pair into the next tier at the landing cell", () => {
    const state = stateWith([[5, 2], [], [], [], []], [2, 1, 1]);
    const { state: next, events } = applyMove(state, 0);
    expect(next.cols[0]).toEqual([5, 3]);
    expect(fuses(events)).toEqual([
      {
        type: "fuse",
        link: 1,
        multiplier: 1,
        tier: 2,
        toTier: 3,
        size: 2,
        cells: [
          { col: 0, row: 1 },
          { col: 0, row: 2 },
        ],
        at: { col: 0, row: 2 },
        points: 8,
      },
    ]);
    // The fused tile settles into the freed cell.
    expect(next.cols[0]).toEqual([5, 3]);
    expect(next.score).toBe(8 + 1);
    expect(next.highest).toBe(5);
    expect(next.lastChain).toBe(1);
  });

  it("does not fuse tiles that differ", () => {
    const { events } = applyMove(stateWith([[5, 2], [], [], [], []], [3, 1, 1]), 0);
    expect(fuses(events)).toHaveLength(0);
  });

  it("fuses three equal tiles in one step and jumps two tiers", () => {
    // Landing 2 touches 2 on its left and right; the 3 beneath it differs.
    const state = stateWith([[5, 2], [3], [5, 2], [], []], [2, 1, 1]);
    const { state: next, events } = applyMove(state, 1);
    const [fuse] = fuses(events);
    expect(fuses(events)).toHaveLength(1);
    expect(fuse).toMatchObject({ size: 3, tier: 2, toTier: 4, at: { col: 1, row: 1 }, points: 16 });
    expect(next.cols).toEqual([[5], [3, 4], [5], [], []]);
    expect(next.score).toBe(16 + 1);
    expect(next.lastChain).toBe(1);
  });

  it("fuses four equal tiles in one step, jumps three tiers and chains on", () => {
    // Landing 2 touches 2 below, 2 left, 2 right. The result (5) lands beside two 5s.
    const state = stateWith([[5, 2], [2], [5, 2], [], []], [2, 1, 1]);
    const { state: next, events } = applyMove(state, 1);
    const all = fuses(events);
    expect(all[0]).toMatchObject({ link: 1, size: 4, tier: 2, toTier: 5, points: 32 });
    // After settling: row 0 holds 5, 5, 5 (columns 0 to 2): a group of three, two tiers up.
    expect(all[1]).toMatchObject({ link: 2, size: 3, tier: 5, toTier: 7, points: 2 ** 7 * 2 });
    expect(all[1]?.at).toEqual({ col: 0, row: 0 });
    expect(next.cols).toEqual([[7], [], [], [], []]);
    expect(next.score).toBe(32 + 256 + 1);
    expect(next.lastChain).toBe(2);
  });

  it("caps the jump of a large group", () => {
    const cols = [[2, 2, 2], [2, 2], [], [], []];
    const result = resolve(
      cols.map((c) => [...c]),
      { col: 0, row: 0 },
      2,
    );
    const [event] = result.events;
    expect(event).toMatchObject({ type: "fuse", size: 5, toTier: 5 });
  });

  it("keeps the top tier when the top tiers fuse", () => {
    const state = stateWith([[MAX_TIER], [], [], [], []], [1, 1, 1]);
    const next = applyMove({ ...state, queue: [MAX_TIER, 1, 1] }, 1);
    // The fused tile stays at the landing cell (column 1); the other one is gone.
    expect(next.state.cols).toEqual([[], [MAX_TIER], [], [], []]);
    expect(fuses(next.events)[0]).toMatchObject({ toTier: MAX_TIER, points: 2 ** MAX_TIER });
    expect(next.state.highest).toBe(MAX_TIER);
  });
});

describe("chain reactions and the combo multiplier", () => {
  // Drop a 1 on column 1: 1+1 -> 2 (settles onto the 2) -> 3 (settles next to the 3) -> 4.
  const chain = () =>
    applyMove(stateWith([[3], [2, 1], [], [], []], [1, 2, 3], { bestChain: 1 }), 1);

  it("repeats fusing after gravity until the board is stable", () => {
    const { state, events } = chain();
    expect(state.cols).toEqual([[4], [], [], [], []]);
    expect(fuses(events).map((f) => [f.link, f.tier, f.toTier, f.size])).toEqual([
      [1, 1, 2, 2],
      [2, 2, 3, 2],
      [3, 3, 4, 2],
    ]);
    expect(findGroups(state.cols.map((c) => [...c]))).toEqual([]);
  });

  it("anchors the first link on the landing cell and later links on the lowest, leftmost cell", () => {
    const all = fuses(chain().events);
    expect(all.map((f) => f.at)).toEqual([
      { col: 1, row: 2 },
      { col: 1, row: 0 },
      { col: 0, row: 0 },
    ]);
  });

  it("multiplies each link by its number: 2^tier x 1, x 2, x 3", () => {
    const { state, events } = chain();
    expect(fuses(events).map((f) => [f.multiplier, f.points])).toEqual([
      [1, 4],
      [2, 16],
      [3, 48],
    ]);
    expect(state.score).toBe(4 + 16 + 48 + 1);
    expect(events.find((e) => e.type === "chain")).toEqual({
      type: "chain",
      links: 3,
      points: 68,
    });
    expect(state.lastChain).toBe(3);
    expect(state.bestChain).toBe(3);
  });

  it("emits the events in order: drop, fuse and settle per link, chain, milestone", () => {
    expect(chain().events.map((e) => e.type)).toEqual([
      "drop",
      "fuse",
      "settle",
      "fuse",
      "settle",
      "fuse",
      "settle",
      "chain",
      "milestone",
    ]);
    expect(chain().events.at(-1)).toEqual({ type: "milestone", tier: 4 });
  });

  it("resets the multiplier on the next move and keeps the longest chain", () => {
    const first = chain().state;
    // Queue is now [2, 3, x]: drop a 2 onto an empty column next to nothing, then pair it.
    const second = applyMove(first, 2).state;
    expect(second.lastChain).toBe(0);
    expect(second.bestChain).toBe(3);
    const pair = applyMove({ ...second, queue: [2, 1, 1] }, 2);
    expect(fuses(pair.events)[0]).toMatchObject({ link: 1, multiplier: 1, points: 8 });
    expect(pair.state.lastChain).toBe(1);
    expect(pair.state.bestChain).toBe(3);
  });

  it("fuses several groups of one round with that round's multiplier", () => {
    // Fusing three 1s removes the supports of the 3 and the 4; both settle next to equal tiles.
    const state = stateWith([[3], [1, 3], [], [1, 4], [4]], [1, 2, 2]);
    const { state: next, events } = applyMove(state, 2);
    const all = fuses(events);
    expect(all).toHaveLength(3);
    expect(all[0]).toMatchObject({ link: 1, size: 3, toTier: 3, points: 8 });
    const round2 = all.slice(1);
    expect(round2.map((f) => [f.link, f.multiplier, f.size, f.tier, f.toTier])).toEqual([
      [2, 2, 3, 3, 5],
      [2, 2, 2, 4, 5],
    ]);
    expect(round2.map((f) => f.at)).toEqual([
      { col: 0, row: 0 },
      { col: 3, row: 0 },
    ]);
    expect(round2.map((f) => f.points)).toEqual([2 ** 5 * 2, 2 ** 5 * 2]);
    expect(next.cols).toEqual([[5], [], [], [5], []]);
    expect(next.score).toBe(8 + 64 + 64 + 1);
    expect(next.lastChain).toBe(2);
    expect(next.highest).toBe(5);
  });

  it("leaves a stable board and a bounded chain after any fuse", () => {
    const { state, events } = chain();
    expect(events.filter((e) => e.type === "fuse").length).toBeLessThanOrEqual(MAX_CHAIN);
    expect(state.cols.flat().length).toBe(1);
  });
});
