import { applyMove, COLS, newGame, type State } from "@web-games/drop-fuse-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBoardPlayer } from "../src/board/player";
import { columns } from "./helpers/play";

const findFusingMove = (): { state: State; column: number } => {
  for (let seed = 1; seed < 200; seed += 1) {
    let state = newGame(seed);
    for (const move of columns(seed, 40)) {
      for (let column = 0; column < COLS; column += 1) {
        if (applyMove(state, column).events.some((event) => event.type === "fuse")) {
          return { state, column };
        }
      }
      state = applyMove(state, move).state;
      if (state.over) break;
    }
  }
  throw new Error("no fusing move found");
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("board player", () => {
  it("shows a reset board without animation", () => {
    const player = createBoardPlayer({ reducedMotion: () => false });
    player.reset([[1, 2], [], [3], [], []]);
    const view = player.view.get();
    expect(view.tiles).toHaveLength(3);
    expect(view.tiles.every((tile) => tile.mode === "rest")).toBe(true);
    expect(view.busy).toBe(false);
  });

  it("plays frames over time and ends on the resting board", () => {
    const { state, column } = findFusingMove();
    const player = createBoardPlayer({ reducedMotion: () => false });
    player.reset(state.cols);
    const step = applyMove(state, column);
    const timeline = player.play(step.events);
    expect(timeline.frames.length).toBeGreaterThan(2);
    expect(player.view.get().busy).toBe(true);
    expect(player.view.get().tiles.some((tile) => tile.mode === "enter")).toBe(true);
    vi.advanceTimersByTime(2000);
    const view = player.view.get();
    expect(view.busy).toBe(false);
    expect(view.tiles.every((tile) => tile.mode === "rest")).toBe(true);
    expect(view.tiles).toHaveLength(step.state.cols.reduce((sum, c) => sum + c.length, 0));
  });

  it("skips to the end when asked", () => {
    const { state, column } = findFusingMove();
    const player = createBoardPlayer({ reducedMotion: () => false });
    player.reset(state.cols);
    player.play(applyMove(state, column).events);
    player.skip();
    expect(player.view.get().busy).toBe(false);
    expect(player.view.get().tiles.every((tile) => tile.mode === "rest")).toBe(true);
  });

  it("stops its animation and resumes from the held frame while the host is paused", () => {
    const { state, column } = findFusingMove();
    const player = createBoardPlayer({ reducedMotion: () => false });
    player.reset(state.cols);
    player.play(applyMove(state, column).events);
    player.pause();
    const held = player.view.get();
    vi.advanceTimersByTime(2000);
    expect(player.view.get()).toEqual(held);
    expect(player.view.get().busy).toBe(true);
    player.resume();
    vi.advanceTimersByTime(2000);
    expect(player.view.get().busy).toBe(false);
    expect(player.view.get().tiles.every((tile) => tile.mode === "rest")).toBe(true);
  });

  it("jumps straight to the end state with reduced motion, still reporting effects", () => {
    const { state, column } = findFusingMove();
    const frames: number[] = [];
    const player = createBoardPlayer({
      reducedMotion: () => true,
      onFrame: (index) => void frames.push(index),
    });
    player.reset(state.cols);
    const step = applyMove(state, column);
    player.play(step.events);
    const view = player.view.get();
    expect(view.busy).toBe(false);
    expect(view.tiles.every((tile) => tile.mode === "rest")).toBe(true);
    expect(view.fx.some((item) => item.fx.kind === "points")).toBe(true);
    expect(view.fx.some((item) => item.fx.kind === "burst")).toBe(false);
    expect(frames.length).toBeGreaterThan(1);
    vi.advanceTimersByTime(1500);
    expect(player.view.get().fx).toHaveLength(0);
  });

  it("expires effects and stops all timers on dispose", () => {
    const { state, column } = findFusingMove();
    const player = createBoardPlayer({ reducedMotion: () => false });
    player.reset(state.cols);
    player.play(applyMove(state, column).events);
    vi.advanceTimersByTime(600);
    expect(player.view.get().fx.length).toBeGreaterThan(0);
    vi.advanceTimersByTime(1500);
    expect(player.view.get().fx).toHaveLength(0);
    player.play(applyMove(state, column).events);
    player.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
