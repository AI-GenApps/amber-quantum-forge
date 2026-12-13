import { applyMove, COLS, newGame, ROWS, type State } from "@web-games/drop-fuse-core";
import { describe, expect, it } from "vitest";
import { buildTimeline, restingTiles, type TileView } from "../src/board/timeline";
import { columns, stateAfter } from "./helpers/play";

const colsOf = (tiles: readonly TileView[]): number[][] => {
  const out: number[][] = Array.from({ length: COLS }, () => []);
  for (const tile of [...tiles].sort((a, b) => a.row - b.row))
    (out[tile.col] as number[]).push(tile.tier);
  return out;
};

/** Plays a game and checks every move's last frame against the next state. */
const playChecked = (seed: number, moves: readonly number[]) => {
  let state: State = newGame(seed);
  let rest = restingTiles(state.cols, 1);
  let seenFuse = 0;
  let seenOverflow = false;
  for (const move of moves) {
    if (state.over) break;
    const step = applyMove(state, move);
    const timeline = buildTimeline(rest.tiles, rest.nextId, step.events);
    const last = timeline.frames[timeline.frames.length - 1];
    expect(colsOf(last?.tiles ?? [])).toEqual(step.state.cols.map((c) => [...c]));
    expect(last?.tiles.every((tile) => tile.mode === "rest")).toBe(true);
    seenFuse += step.events.filter((event) => event.type === "fuse").length;
    seenOverflow ||= step.events.some((event) => event.type === "overflow");
    rest = { tiles: [...timeline.rest], nextId: timeline.nextId };
    state = step.state;
  }
  return { seenFuse, seenOverflow, state };
};

describe("move timeline", () => {
  it("ends on exactly the board the core computed, for many random games", () => {
    let fuses = 0;
    let overflows = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const result = playChecked(seed, columns(seed, 120));
      fuses += result.seenFuse;
      if (result.seenOverflow) overflows += 1;
    }
    expect(fuses).toBeGreaterThan(200);
    expect(overflows).toBeGreaterThan(0);
  });

  it("opens with the drop, slides the group together, pops the new tile and settles", () => {
    // Find a seed and move that fuse two tiles.
    let found = false;
    for (let seed = 1; seed < 50 && !found; seed += 1) {
      const state = stateAfter(seed, [0]);
      for (let column = 0; column < COLS && !found; column += 1) {
        const step = applyMove(state, column);
        const fuse = step.events.find((event) => event.type === "fuse");
        if (!fuse) continue;
        found = true;
        const rest = restingTiles(state.cols, 1);
        const timeline = buildTimeline(rest.tiles, rest.nextId, step.events);
        const modes = timeline.frames.map((frame) => frame.tiles.map((t) => t.mode));
        expect(modes[0]).toContain("enter");
        expect(modes.some((m) => m.includes("join"))).toBe(true);
        expect(modes.some((m) => m.includes("pop"))).toBe(true);
        const pop = timeline.frames.find((frame) => frame.tiles.some((t) => t.mode === "pop"));
        expect(pop?.fx.some((fx) => fx.kind === "points")).toBe(true);
        expect(pop?.fx.some((fx) => fx.kind === "burst")).toBe(true);
      }
    }
    expect(found).toBe(true);
  });

  it("keeps tile identities across moves so a resting tile never remounts", () => {
    const state = newGame(3);
    const first = applyMove(state, 0);
    const rest = restingTiles(state.cols, 1);
    const one = buildTimeline(rest.tiles, rest.nextId, first.events);
    const second = applyMove(first.state, 4);
    const two = buildTimeline(one.rest, one.nextId, second.events);
    const ids = new Set(one.rest.map((tile) => tile.id));
    const kept = two.rest.filter((tile) => ids.has(tile.id));
    expect(kept.length).toBeGreaterThan(0);
    expect(new Set(two.rest.map((tile) => tile.id)).size).toBe(two.rest.length);
  });

  it("shows an overflowing tile above the board and then removes it", () => {
    // Fill column 0 with alternating tiers (never equal neighbours) and drop a third tier.
    const tall = [1, 2, 1, 2, 1, 2, 1];
    const base = newGame(1);
    const state: State = {
      ...base,
      cols: [tall, [], [], [], []],
      queue: [3, 1, 1],
      highest: 3,
    };
    const step = applyMove(state, 0);
    expect(step.events.some((event) => event.type === "overflow")).toBe(true);
    const rest = restingTiles(state.cols, 1);
    const timeline = buildTimeline(rest.tiles, rest.nextId, step.events);
    const over = timeline.frames.find((frame) => frame.tiles.some((t) => t.mode === "overflow"));
    expect(over?.tiles.find((t) => t.mode === "overflow")?.row).toBe(ROWS);
    expect(over?.fx.some((fx) => fx.kind === "over")).toBe(true);
    const last = timeline.frames[timeline.frames.length - 1];
    expect(last?.tiles.some((t) => t.row >= ROWS)).toBe(false);
  });

  it("attaches chain and milestone banners to a frame", () => {
    let chained = false;
    for (let seed = 1; seed <= 80 && !chained; seed += 1) {
      let state: State = newGame(seed);
      for (const move of columns(seed, 150)) {
        if (state.over) break;
        const step = applyMove(state, move);
        if (step.events.some((event) => event.type === "chain")) {
          const rest = restingTiles(state.cols, 1);
          const timeline = buildTimeline(rest.tiles, rest.nextId, step.events);
          const kinds = timeline.frames.flatMap((frame) => frame.fx.map((fx) => fx.kind));
          expect(kinds).toContain("chain");
          chained = true;
          break;
        }
        state = step.state;
      }
    }
    expect(chained).toBe(true);
  });
});
