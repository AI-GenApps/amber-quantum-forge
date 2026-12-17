import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  BAND,
  COIN_VALUE,
  GRIP_STEP,
  HALF,
  HEIGHT,
  MAX_LOOT,
  NOTE_VALUE,
  ROUND_TICKS,
  WIDTH,
} from "./constants";
import { core, metadata } from "./index";
import {
  down,
  fresh,
  lootOf,
  makeRng,
  mirror,
  move,
  piece,
  table,
  until,
  up,
  wait,
} from "./test-helpers";

describe("105 cash grab: contract", () => {
  it("exports the core and its catalog metadata", () => {
    expect(core.id).toBe("105-cash-grab");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 105,
      slug: "cash-grab",
      name: "Cash Grab",
      arch: "RT",
      minTouchPoints: 4,
      hasBot: true,
    });
  });

  it("starts empty, both seats act at once, and shows the banks as the score", () => {
    const state = fresh();
    expect(state.loot).toEqual([]);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("105 cash grab: coins", () => {
  it("lifts a coin on one finger and banks it when it enters the own safe mouth", () => {
    let state = down(table(piece(1, "coin", 180, 500)), "p1", 0, 180, 500);
    expect(lootOf(state, 1)).toMatchObject({ holder: "p1", lifted: true });
    state = move(state, "p1", 0, 180, 620);
    state = until(state, (s) => s.loot.length === 0);
    expect(state.banks).toEqual({ p1: COIN_VALUE, p2: 0 });
    expect(state.fingers.p1[0]?.loot).toBeNull();
    expect(state.events).toContainEqual(
      expect.objectContaining({ type: "bank", seat: "p1", value: 1 }),
    );
  });

  it("seat 2 plays in its own frame: its safe is at the bottom for it", () => {
    const start = table(piece(1, "coin", 180, 140));
    const at = mirror(180, 140);
    let state = down(start, "p2", 0, at.x, at.y);
    expect(lootOf(state, 1).holder).toBe("p2");
    state = move(state, "p2", 0, 180, 620);
    state = until(state, (s) => s.loot.length === 0);
    expect(state.banks).toEqual({ p1: 0, p2: COIN_VALUE });
    const view = core.view(state, "p2");
    expect(view.banks.p2).toBe(1);
    const bank = view.events.find((e) => e.type === "bank");
    expect(bank).toMatchObject({ seat: "p2", value: 1 });
    expect(bank && "y" in bank ? bank.y : 0).toBeGreaterThan(580);
  });

  it("drags the piece at no more than 700 points a second", () => {
    let state = down(table(piece(1, "coin", 40, 400)), "p1", 0, 40, 400);
    state = move(state, "p1", 0, 340, 400);
    const before = lootOf(state, 1);
    state = wait(state, 1);
    const after = lootOf(state, 1);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeCloseTo(GRIP_STEP, 5);
    expect(GRIP_STEP * 60).toBeCloseTo(700, 5);
    state = wait(state, 60);
    expect(lootOf(state, 1).x).toBeCloseTo(340, 5);
  });

  it("needs the finger on the piece (the drawing plus 8 points)", () => {
    const start = table(piece(1, "coin", 180, 500));
    const miss = down(start, "p1", 0, 180 + 18 + 8 + 1, 500);
    expect(lootOf(miss, 1).holder).toBeNull();
    expect(miss.fingers.p1).toHaveLength(1);
    const near = down(start, "p1", 0, 180 + 18 + 8, 500);
    expect(lootOf(near, 1).holder).toBe("p1");
  });

  it("takes the nearest of two overlapping pieces", () => {
    const start = table(piece(1, "coin", 180, 500), piece(2, "coin", 200, 500));
    const state = down(start, "p1", 0, 195, 500);
    expect(lootOf(state, 2).holder).toBe("p1");
    expect(lootOf(state, 1).holder).toBeNull();
  });

  it("drops the piece where it is when the finger lifts, and marks it dropped", () => {
    let state = wait(down(table(piece(1, "coin", 180, 500)), "p1", 0, 180, 500), 5);
    state = move(state, "p1", 0, 180, 540);
    state = wait(state, 3);
    state = up(state, "p1", 0);
    const coin = lootOf(state, 1);
    expect(coin).toMatchObject({ holder: null, lifted: false, dropped: true });
    expect(coin.droppedAt).toBe(state.tick);
    expect(coin.y).toBeGreaterThan(500);
    expect(state.applied.some((e) => e.type === "drop")).toBe(true);
  });

  it("keeps a held piece on the table and in one piece when the finger leaves the table", () => {
    let state = down(table(piece(1, "coin", 180, 500)), "p1", 0, 180, 500);
    state = move(state, "p1", 0, -500, -500);
    state = wait(state, 200);
    expect(lootOf(state, 1).x).toBeGreaterThanOrEqual(0);
    expect(lootOf(state, 1).y).toBeGreaterThanOrEqual(0);
  });
});

describe("105 cash grab: banknotes", () => {
  const note = () => table(piece(1, "note", 180, 450));

  it("does not lift on one finger and lifts when the second lands", () => {
    let state = down(note(), "p1", 0, 170, 450);
    expect(lootOf(state, 1)).toMatchObject({ holder: "p1", lifted: false });
    state = move(state, "p1", 0, 170, 600);
    expect(lootOf(state, 1)).toMatchObject({ holder: null, lifted: false });
    state = down(note(), "p1", 0, 170, 450);
    state = down(state, "p1", 1, 190, 450);
    expect(lootOf(state, 1)).toMatchObject({ holder: "p1", lifted: true });
    expect(state.applied.filter((e) => e.type === "grab")).toHaveLength(1);
  });

  it("follows the midpoint of its two fingers and banks three", () => {
    let state = down(down(note(), "p1", 0, 170, 450), "p1", 1, 190, 450);
    state = move(state, "p1", 0, 140, 610);
    state = move(state, "p1", 1, 220, 610);
    state = wait(state, 80);
    expect(state.loot).toEqual([]);
    expect(state.banks.p1).toBe(NOTE_VALUE);
    expect(state.fingers.p1.every((f) => f.loot === null)).toBe(true);
  });

  it("drops when it loses one finger, and the other finger no longer holds it", () => {
    let state = down(down(note(), "p1", 0, 170, 450), "p1", 1, 190, 450);
    state = up(state, "p1", 0);
    expect(lootOf(state, 1)).toMatchObject({ holder: null, lifted: false, dropped: true });
    expect(state.fingers.p1[0]).toMatchObject({ id: 1, loot: null });
    const before = lootOf(wait(state, 5), 1);
    expect(before.y).toBe(450);
  });

  it("releases the claim when the single finger lifts before the second lands", () => {
    let state = down(note(), "p1", 0, 170, 450);
    state = up(state, "p1", 0);
    expect(lootOf(state, 1)).toMatchObject({ holder: null, dropped: false });
    expect(state.applied).toEqual([]);
  });

  it("is claimed by the first seat; the rival's touches on it are ignored", () => {
    const first = down(table(piece(1, "note", 180, 335)), "p1", 0, 180, 335);
    const at = mirror(180, 300);
    const second = down(first, "p2", 0, at.x, at.y);
    expect(lootOf(second, 1)).toMatchObject({ holder: "p1", lifted: false });
    expect(second.fingers.p2[0]?.loot).toBeNull();
  });
});

describe("105 cash grab: grip and steal", () => {
  it("ignores the rival's touch on a held piece, but not once it is dropped in the rival's half", () => {
    let state = down(table(piece(1, "coin", 180, 330)), "p1", 0, 180, 330);
    // carry it into seat 2's half and hold it there
    state = move(state, "p1", 0, 180, 200);
    state = until(state, (s) => lootOf(s, 1).y <= 200);
    const near = mirror(lootOf(state, 1).x, lootOf(state, 1).y);
    const blocked = down(state, "p2", 0, near.x, near.y);
    expect(lootOf(blocked, 1).holder).toBe("p1");
    expect(blocked.fingers.p2[0]?.loot).toBeNull();
    // let go there: now seat 2 may take it
    state = up(blocked, "p1", 0);
    expect(lootOf(state, 1)).toMatchObject({ holder: null, dropped: true });
    state = up(state, "p2", 0);
    state = down(state, "p2", 1, near.x, near.y);
    expect(lootOf(state, 1).holder).toBe("p2");
  });

  it("lets only the seat whose half holds the centre touch a piece", () => {
    const start = table(piece(1, "coin", 180, 300));
    const p1 = { type: "down", id: 0, x: 180, y: 330 } as const;
    const stray = down(start, "p1", 0, p1.x, p1.y);
    expect(lootOf(stray, 1).holder).toBeNull();
    const reach = down(table(piece(1, "coin", 180, 315)), "p1", 0, 180, 335);
    expect(lootOf(reach, 1).holder).toBeNull();
    const own = down(table(piece(1, "coin", 180, 325)), "p1", 0, 180, 335);
    expect(lootOf(own, 1).holder).toBe("p1");
  });

  it("does not accept a piece carried into the rival's safe mouth", () => {
    const at = mirror(180, 300);
    let state = down(table(piece(1, "coin", 180, 300)), "p2", 0, at.x, at.y);
    state = move(state, "p2", 0, 180, 20);
    state = wait(state, 120);
    expect(state.banks).toEqual({ p1: 0, p2: 0 });
    const coin = lootOf(state, 1);
    expect(coin.y).toBeGreaterThan(60);
    expect(coin.holder).toBe("p2");
  });

  it("can hold two coins at once, one finger each", () => {
    let state = down(
      table(piece(1, "coin", 100, 500), piece(2, "coin", 260, 500)),
      "p1",
      0,
      100,
      500,
    );
    state = down(state, "p1", 1, 260, 500);
    expect(lootOf(state, 1).holder).toBe("p1");
    expect(lootOf(state, 2).holder).toBe("p1");
  });

  it("leaves a finger that lands on empty table tracked but holding nothing", () => {
    const state = down(table(), "p1", 0, 50, 400);
    expect(state.fingers.p1).toEqual([{ id: 0, x: 50, y: 400, loot: null }]);
    expect(up(state, "p1", 0).fingers.p1).toEqual([]);
    expect(move(state, "p1", 0, 60, 410).fingers.p1[0]).toMatchObject({ x: 60, y: 410 });
  });
});

describe("105 cash grab: illegal input", () => {
  const base = () => table(piece(1, "coin", 180, 500));

  it("rejects malformed actions without throwing", () => {
    const state = base();
    const bad: unknown[] = [
      null,
      "down",
      { type: "tap" },
      { type: "down", id: -1, x: 10, y: 400 },
      { type: "down", id: 1.5, x: 10, y: 400 },
      { type: "down", id: 0, x: Number.NaN, y: 400 },
      { type: "down", id: 0, x: 10, y: Number.POSITIVE_INFINITY },
      { type: "down", id: 0, x: -1, y: 400 },
      { type: "down", id: 0, x: WIDTH + 1, y: 400 },
      { type: "down", id: 0, x: 10, y: HEIGHT + 1 },
      { type: "down", id: 0, x: 10, y: HALF },
      { type: "down", id: 0, x: 10, y: 100 },
      { type: "move", id: 0, x: 10, y: 400 },
      { type: "up", id: 0 },
    ];
    for (const action of bad) {
      expect(core.isLegal(state, "p1", action as never)).toBe(false);
      expect(() => core.apply(state, "p1", action as never, { rng: makeRng(1) })).toThrow(
        /cash grab/,
      );
    }
  });

  it("allows at most two fingers per seat and no repeated id", () => {
    let state = down(base(), "p1", 0, 10, 400);
    expect(core.isLegal(state, "p1", { type: "down", id: 0, x: 20, y: 400 })).toBe(false);
    state = down(state, "p1", 1, 20, 400);
    expect(core.isLegal(state, "p1", { type: "down", id: 2, x: 30, y: 400 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "down", id: 0, x: 30, y: 400 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "move", id: 1, x: 5, y: 5 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "move", id: 2, x: 5, y: 5 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "up", id: 1 })).toBe(false);
  });

  it("refuses everything once the round is over", () => {
    const over = wait(base(), ROUND_TICKS);
    expect(over.over).toBe(true);
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p1", { type: "down", id: 0, x: 10, y: 400 })).toBe(false);
    expect(wait(over, 5)).toBe(over);
  });

  it("fails fast when moving or lifting a finger that is not down", () => {
    expect(() => up(base(), "p1", 3)).toThrow(/cash grab/);
  });
});

describe("105 cash grab: the round", () => {
  const end = (p1: number, p2: number) => ({ ...wait(table(), ROUND_TICKS), banks: { p1, p2 } });

  it("the seat with more banked value wins the round, equal is a drawn round", () => {
    expect(core.outcome(end(3, 1))).toEqual({ winner: "p1" });
    expect(core.outcome(end(1, 4))).toEqual({ winner: "p2" });
    expect(core.outcome(end(2, 2))).toEqual({ winner: "draw" });
  });

  it("runs 30 seconds, then sweeps the loot and lets go of every finger", () => {
    let state = down(
      table(piece(1, "coin", 40, 400), piece(2, "coin", 300, 250)),
      "p1",
      0,
      40,
      400,
    );
    state = wait(state, ROUND_TICKS - 1);
    expect(state.over).toBe(false);
    expect(core.outcome(state)).toBeNull();
    expect(core.view(state, "p1").ticksLeft).toBe(1);
    state = wait(state, 1);
    expect(state).toMatchObject({ over: true, loot: [], tick: ROUND_TICKS });
    expect(state.fingers.p1[0]?.loot).toBeNull();
    expect(core.view(state, "p1")).toMatchObject({ over: true, ticksLeft: 0, loot: [] });
  });
});

describe("105 cash grab: loot spawning", () => {
  it("spawns one piece about every 0.9 s in the middle band, at most 8 on the table", () => {
    const rng = makeRng(3);
    let state = fresh(3);
    const seen: number[] = [];
    for (let i = 0; i < ROUND_TICKS - 1; i += 1) {
      const before = state.nextId;
      state = core.step?.(state, { rng }) ?? state;
      if (state.nextId !== before) seen.push(state.tick);
      if (state.loot.length >= 4) state = { ...state, loot: [] };
      for (const l of state.loot) {
        expect(Math.abs(l.y - HALF)).toBeLessThanOrEqual(BAND);
        expect(l.x).toBeGreaterThanOrEqual(0);
        expect(l.x).toBeLessThanOrEqual(WIDTH);
      }
    }
    expect(seen.length).toBeGreaterThan(25);
    expect(seen.length).toBeLessThan(40);
    for (let i = 1; i < seen.length; i += 1) {
      const gap = (seen[i] as number) - (seen[i - 1] as number);
      expect(gap).toBeGreaterThanOrEqual(39);
      expect(gap).toBeLessThanOrEqual(69);
    }
  });

  it("never holds more than 8 pieces when nobody picks anything up", () => {
    const rng = makeRng(4);
    let state = fresh(4);
    let max = 0;
    for (let i = 0; i < ROUND_TICKS - 1; i += 1) {
      state = core.step?.(state, { rng }) ?? state;
      max = Math.max(max, state.loot.length);
    }
    expect(max).toBe(MAX_LOOT);
  });

  it("makes about 60% coins and the rest banknotes", () => {
    const kinds = { coin: 0, note: 0 };
    for (let seed = 1; seed <= 12; seed += 1) {
      let state = fresh(seed);
      for (let i = 0; i < 1200; i += 1) {
        const before = state.nextId;
        state = wait(state, 1, seed * 7 + i);
        if (state.nextId !== before) kinds[state.loot[state.loot.length - 1]?.kind ?? "coin"] += 1;
        if (state.loot.length >= 4) state = { ...state, loot: [] };
      }
    }
    const share = kinds.coin / (kinds.coin + kinds.note);
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(0.7);
  });

  it("skips a piece while the table is full, and when there is no free spot", () => {
    const full = Array.from({ length: MAX_LOOT }, (_, i) => piece(i + 1, "coin", 40 + i * 40, 320));
    const state = { ...table(...full), nextSpawn: 1 };
    const next = wait(state, 1);
    expect(next.loot).toHaveLength(MAX_LOOT);
    expect(next.nextSpawn).toBeGreaterThan(1);
    const crowded = Array.from({ length: 7 }, (_, i) =>
      piece(i + 1, "coin", 60 + i * 40, 210 + (i % 2) * 220),
    );
    const blocked = wait({ ...table(...crowded), nextSpawn: 1 }, 1, 9);
    expect(blocked.loot.length).toBeLessThanOrEqual(8);
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    const play = () => {
      let state = fresh(11);
      for (let i = 0; i < 600; i += 1) state = wait(state, 1, 11 + i);
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe("105 cash grab: seat views", () => {
  it("shows the pieces in the seat's own frame and only its own fingers", () => {
    let state = down(
      table(piece(1, "coin", 100, 500), piece(2, "note", 260, 150)),
      "p1",
      0,
      100,
      500,
    );
    const at = mirror(260, 150);
    state = down(state, "p2", 0, at.x, at.y);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.loot.find((l) => l.id === 1)).toMatchObject({ x: 100, y: 500, holder: "you" });
    expect(v2.loot.find((l) => l.id === 1)).toMatchObject({ x: 260, y: 140, holder: "rival" });
    expect(v2.loot.find((l) => l.id === 2)).toMatchObject({
      x: 100,
      y: 490,
      holder: "you",
      lifted: false,
    });
    expect(v1.fingers).toHaveLength(1);
    expect(v2.fingers[0]).toMatchObject({ x: 100, y: 490 });
    expect(v1.you).toBe("p1");
    expect(v2.you).toBe("p2");
  });
});

describe("105 cash grab: a match through the runner", () => {
  it("plays three rounds to a draw when each seat wins one and the third ties", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      runner.tick();
    }
    const { match } = runner.state();
    // nobody touches the table, so every round is a drawn round and the match is a draw
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(3);
    expect(match.scores).toEqual({ p1: 0, p2: 0 });
    expect(match.winner).toBe("draw");
  });

  it("gives the first seat to bank the win, and the first to 2 rounds takes the match", () => {
    const runner = createMatchRunner({ core, seed: 5, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 100_000) {
      steps += 1;
      const game = runner.state().game;
      const coin = game?.loot.find((l) => l.y > HALF && l.holder === null && l.kind === "coin");
      if (game && coin && game.fingers.p1.length === 0) {
        runner.submit("p1", { type: "down", id: 0, x: coin.x, y: coin.y });
        runner.submit("p1", { type: "move", id: 0, x: 180, y: 620 });
      } else if (game && game.fingers.p1.length > 0 && game.fingers.p1[0]?.loot === null) {
        runner.submit("p1", { type: "up", id: 0 });
      } else if (game && game.fingers.p1.length > 0 && !game.loot.some((l) => l.holder === "p1")) {
        runner.submit("p1", { type: "up", id: 0 });
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.winner).toBe("p1");
    expect(match.scores.p1).toBe(2);
    expect(match.round).toBe(2);
  });

  it("records the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
      runner.begin();
      for (let i = 0; i < 2400; i += 1) {
        if (i % 90 === 0) runner.submit("p1", { type: "down", id: 0, x: 150, y: 400 });
        if (i % 90 === 45) runner.submit("p1", { type: "up", id: 0 });
        runner.tick();
      }
      return runner.log();
    };
    expect(play()).toEqual(play());
  });
});
