import { describe, expect, it } from "vitest";
import { createSplatBot, DETOUR_EVERY, DETOUR_MAX, LEVELS } from "./bot";
import { fresh, makeRng, send, wait } from "./helpers.testkit";
import {
  BOARD_H,
  BOARD_W,
  boardVector,
  CELL_COUNT,
  core,
  MAX_SPEED,
  type SplatAction,
  type SplatState,
} from "./index";
import { blockLanes, fullestBlock, nearestBlock, scanBlocks, sweepPoint } from "./plan";

const LEVEL_LIST = [1, 2, 3] as const;
type Level = 1 | 2 | 3;

/** Drives one seat with a bot for `steps` steps against an idle rival; checks every action. */
const drive = (
  level: Level,
  seat: "p1" | "p2",
  steps: number,
  seed = 1,
  start: SplatState = fresh(seed),
): { state: SplatState; sent: number } => {
  const bot = createSplatBot();
  const rng = makeRng(seed);
  let state = start;
  let sent = 0;
  for (let i = 0; i < steps; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      expect(Math.hypot(action.x, action.y)).toBeLessThanOrEqual(LEVELS[level].speed + 1e-9);
      state = send(state, seat, action);
      sent += 1;
    }
    state = wait(state, 1);
  }
  return { state, sent };
};

describe("76 splat race: bot", () => {
  it("is exported on the core and only sends legal sticks, at every level and from both seats", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVEL_LIST) {
      for (const seat of ["p1", "p2"] as const) {
        expect(drive(level, seat, 1500, 3).sent).toBeGreaterThan(5);
      }
    }
  });

  it("sends a stick only when the heading changes, not on every step", () => {
    for (const level of LEVEL_LIST) {
      expect(drive(level, "p1", 600).sent).toBeLessThan(300);
    }
    const bot = createSplatBot();
    const first = bot.pick(core.view(fresh(), "p1"), makeRng(1), 1) as SplatAction;
    const held = send(fresh(), "p1", first);
    expect(bot.pick(core.view(held, "p1"), makeRng(1), 1)).toBeNull();
  });

  it("starts toward the first sweep point; seat 2 drives in its own turned frame", () => {
    const one = createSplatBot().pick(core.view(fresh(), "p1"), makeRng(1), 1) as SplatAction;
    const two = createSplatBot().pick(core.view(fresh(), "p2"), makeRng(1), 1) as SplatAction;
    // both go to the left edge first: seat 1 stick points left, seat 2's frame is turned, so right
    expect(one.x).toBeLessThan(0);
    expect(two.x).toBeGreaterThan(0);
    expect(boardVector("p2", two).x).toBeLessThan(0);
    expect(Math.abs(one.x)).toBeCloseTo(LEVELS[1].speed, 2);
  });

  it("paints more as the level rises, alone on the board", () => {
    const share = (level: Level) => drive(level, "p1", 2700, 5).state.cells.p1 / CELL_COUNT;
    const [easy, medium, hard] = [share(1), share(2), share(3)];
    expect(easy).toBeGreaterThan(0.2);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(hard).toBeGreaterThan(0.6);
  });

  it("keeps the roller on the board and never above its speed", () => {
    for (const level of LEVEL_LIST) {
      const bot = createSplatBot();
      const rng = makeRng(9);
      let state = fresh(9);
      for (let i = 0; i < 1200; i += 1) {
        const before = state.rollers.p2;
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action) state = send(state, "p2", action);
        state = wait(state, 1);
        const after = state.rollers.p2;
        expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThanOrEqual(
          MAX_SPEED * LEVELS[level].speed + 1e-9,
        );
        expect(after.x).toBeGreaterThanOrEqual(0);
        expect(after.x).toBeLessThanOrEqual(BOARD_W);
        expect(after.y).toBeGreaterThanOrEqual(0);
        expect(after.y).toBeLessThanOrEqual(BOARD_H);
      }
    }
  });

  it("detours at random every 8 s at the easy level, then goes back to the sweep", () => {
    let differing = 0;
    for (let seed = 1; seed <= 10; seed += 1) {
      const view = core.view(fresh(seed), "p1");
      const bot = createSplatBot();
      const calm = createSplatBot().pick({ ...view, tick: DETOUR_EVERY - 1 }, makeRng(seed), 1);
      bot.pick(view, makeRng(seed), 1);
      const detour = bot.pick({ ...view, tick: DETOUR_EVERY }, makeRng(seed), 1);
      if (JSON.stringify(detour) !== JSON.stringify(calm)) differing += 1;
      const back = bot.pick({ ...view, tick: DETOUR_EVERY + DETOUR_MAX }, makeRng(seed), 1);
      expect(back).toEqual(calm);
    }
    expect(differing).toBeGreaterThanOrEqual(8);
  });

  it("medium drives to the block with the most cells that are not its colour", () => {
    // everything is seat 1's colour except the top left corner
    const board = new Uint8Array(CELL_COUNT).fill(1);
    for (let y = 0; y < 6; y += 1) for (let x = 0; x < 6; x += 1) board[y * BOARD_W + x] = 0;
    const state: SplatState = { ...fresh(), board };
    const action = createSplatBot().pick(core.view(state, "p1"), makeRng(2), 2) as SplatAction;
    expect(action.x).toBeLessThan(0);
    expect(action.y).toBeLessThan(0);
    expect(Math.hypot(action.x, action.y)).toBeCloseTo(LEVELS[2].speed, 2);
  });

  it("hard prefers blocks the rival painted in the last 5 s", () => {
    // two equally open blocks, left and right of the roller; the right one is fresh rival paint
    const board = new Uint8Array(CELL_COUNT).fill(1);
    const stamp = new Uint16Array(CELL_COUNT);
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 6; x += 1) board[y * BOARD_W + x] = 0;
      for (let x = 18; x < 24; x += 1) {
        board[y * BOARD_W + x] = 2;
        stamp[y * BOARD_W + x] = 900;
      }
    }
    for (let seed = 1; seed <= 10; seed += 1) {
      const state: SplatState = { ...fresh(), tick: 1000, board, stamp };
      const action = createSplatBot().pick(core.view(state, "p1"), makeRng(seed), 3) as SplatAction;
      expect(action.x).toBeGreaterThan(0);
      expect(action.y).toBeLessThan(0);
    }
  });

  it("hard retargets at least every 2 s and heads for an open block first", () => {
    const bot = createSplatBot();
    const rng = makeRng(4);
    let state = fresh(4);
    const headings = new Set<string>();
    for (let i = 0; i < 700; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        headings.add(`${Math.sign(action.x)}${Math.sign(action.y)}`);
        state = send(state, "p1", action);
      }
      state = wait(state, 1);
    }
    expect(headings.size).toBeGreaterThanOrEqual(3);
  });

  it("falls back to the sweep and stays legal when its own colour covers the whole board", () => {
    const board = new Uint8Array(CELL_COUNT).fill(1);
    const state: SplatState = { ...fresh(), board };
    for (const level of [2, 3] as const) {
      const bot = createSplatBot();
      const action = bot.pick(core.view(state, "p1"), makeRng(1), level);
      expect(action === null || core.isLegal(state, "p1", action)).toBe(true);
    }
  });

  it("does nothing once the round is over and starts fresh after reset", () => {
    const bot = createSplatBot();
    const done = wait(fresh(), 2700);
    expect(bot.pick(core.view(done, "p1"), makeRng(1), 3)).toBeNull();
    bot.pick({ ...core.view(fresh(), "p1"), tick: 2000 }, makeRng(1), 2);
    bot.reset?.();
    const again = bot.pick(core.view(fresh(), "p1"), makeRng(1), 2);
    expect(again).toEqual(createSplatBot().pick(core.view(fresh(), "p1"), makeRng(1), 2));
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVEL_LIST) {
      expect(drive(level, "p1", 900, 21).state).toEqual(drive(level, "p1", 900, 21).state);
    }
  });
});

describe("76 splat race: bot planning", () => {
  it("sweeps in rows less than a brush apart, from its own end, and bounces at the far end", () => {
    const first = sweepPoint("p1", 0);
    expect(first.x).toBeCloseTo(1.6, 10);
    expect(first.y).toBeCloseTo(BOARD_H - 1.6, 10);
    expect(sweepPoint("p2", 0).y).toBeCloseTo(1.6, 10);
    expect(sweepPoint("p1", 1).x).toBeCloseTo(BOARD_W - 1.6, 10);
    expect(sweepPoint("p1", 2).x).toBeCloseTo(BOARD_W - 1.6, 10);
    expect(sweepPoint("p1", 3).x).toBeCloseTo(1.6, 10);
    const gap = first.y - sweepPoint("p1", 2).y;
    expect(gap).toBeGreaterThan(2.5);
    expect(gap).toBeLessThan(3.2);
    // the 14th row is the far end; the next row comes back
    expect(sweepPoint("p1", 26).y).toBeCloseTo(1.6, 10);
    expect(sweepPoint("p1", 28).y).toBeCloseTo(sweepPoint("p1", 24).y, 10);
  });

  it("lays two lanes 3 cells apart in a block, so no stripe is left unpainted", () => {
    const lanes = blockLanes({ x: 6, y: 12, open: 36, fresh: 0 }, { x: 0, y: 0 });
    expect(lanes).toHaveLength(4);
    const ys = [...new Set(lanes.map((p) => p.y))].sort((a, b) => a - b);
    expect(ys).toHaveLength(2);
    expect((ys[1] ?? 0) - (ys[0] ?? 0)).toBeLessThan(3.2);
    for (const point of lanes) {
      expect(point.x).toBeGreaterThanOrEqual(1.6);
      expect(point.x).toBeLessThanOrEqual(BOARD_W - 1.6);
    }
    // it enters from the nearer side
    expect(lanes[0]?.x).toBeLessThan(lanes[1]?.x ?? 0);
    const fromRight = blockLanes({ x: 6, y: 12, open: 36, fresh: 0 }, { x: 24, y: 42 });
    expect(fromRight[0]?.x).toBeGreaterThan(fromRight[1]?.x ?? 0);
    expect(fromRight[0]?.y).toBeGreaterThan(fromRight[3]?.y ?? 99);
  });

  it("scans every 6 by 6 block on a 3 cell grid and counts open and fresh cells", () => {
    const blocks = scanBlocks(core.view(fresh(), "p1"));
    expect(blocks).toHaveLength(7 * 13);
    expect(blocks.every((b) => b.open === 36 && b.fresh === 0)).toBe(true);
    const board = new Uint8Array(CELL_COUNT);
    const stamp = new Uint16Array(CELL_COUNT);
    board[0] = 2;
    stamp[0] = 95;
    board[1] = 1;
    const view = core.view({ ...fresh(), tick: 100, board, stamp }, "p1");
    expect(scanBlocks(view)[0]).toMatchObject({ x: 0, y: 0, open: 35, fresh: 1 });
    const old = core.view({ ...fresh(), tick: 1000, board, stamp }, "p1");
    expect(scanBlocks(old)[0]).toMatchObject({ open: 35, fresh: 0 });
  });

  it("picks nothing when no cell is open", () => {
    const view = core.view({ ...fresh(), board: new Uint8Array(CELL_COUNT).fill(1) }, "p1");
    const blocks = scanBlocks(view);
    expect(fullestBlock(view, blocks, makeRng(1))).toBeNull();
    expect(nearestBlock(view, blocks, makeRng(1))).toBeNull();
  });

  it("falls back to the fullest block when none has 18 open cells", () => {
    const board = new Uint8Array(CELL_COUNT).fill(1);
    // one cell in three is open: 12 in the 6 by 6 block, under the threshold of 18
    for (let y = 30; y < 36; y += 1) {
      for (let x = 12; x < 18; x += 1) if ((x + y) % 3 === 0) board[y * BOARD_W + x] = 0;
    }
    const view = core.view({ ...fresh(), board }, "p1");
    const block = nearestBlock(view, scanBlocks(view), makeRng(3));
    expect(block).not.toBeNull();
    expect(block?.open).toBeLessThan(18);
    expect(block?.open).toBeGreaterThan(0);
  });
});
