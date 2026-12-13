import { IllegalMoveError, rngInt } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  CATALYST_CAP_BONUS,
  CATALYST_EVERY,
  type ForgeEvent,
  hasWon,
  isOver,
  LEFT,
  legalMoves,
  movesUntilCatalyst,
  newGame,
  RIGHT,
  SAND_ONE_IN,
  scoreOf,
  UP,
} from "../src/index";
import { C, cornerBot, play, STUCK_ROWS, stateOf } from "./helpers";

const of = (events: readonly ForgeEvent[], type: ForgeEvent["type"]) =>
  events.filter((e) => e.type === type);

describe("a new game", () => {
  it("has two seeded material tiles and nothing else", () => {
    const state = newGame(42);
    const tiles = state.board.filter((cell) => cell !== 0);
    expect(tiles).toHaveLength(2);
    expect(tiles.every((cell) => cell === 1 || cell === 2)).toBe(true);
    expect([state.moves, state.score, state.catalysts]).toEqual([0, 0, 0]);
    expect(state.top).toBe(Math.max(...tiles) - 1);
    expect(bestOf(state)).toBe(state.top);
    expect(scoreOf(state)).toBe(0);
    expect(isOver(state)).toBe(false);
    expect(legalMoves(state).length).toBeGreaterThan(0);
  });

  it("is deterministic and depends on the seed", () => {
    expect(newGame(7)).toEqual(newGame(7));
    const boards = new Set(Array.from({ length: 50 }, (_, seed) => newGame(seed).board.join()));
    expect(boards.size).toBeGreaterThan(30);
  });

  it("marks the spawned materials as discovered", () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const state = newGame(seed);
      for (const cell of state.board)
        if (cell !== 0) expect(state.discovered & (1 << (cell - 1))).not.toBe(0);
    }
  });

  it("spawns a sand about one time in SAND_ONE_IN and a pebble otherwise", () => {
    let sand = 0;
    let total = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      for (const cell of newGame(seed).board) {
        if (cell === 0) continue;
        total += 1;
        if (cell === 2) sand += 1;
      }
    }
    expect(SAND_ONE_IN).toBe(10);
    expect(total).toBe(800);
    expect(sand / total).toBeGreaterThan(0.06);
    expect(sand / total).toBeLessThan(0.14);
  });
});

describe("spawning", () => {
  it("adds exactly one tile per move on a seeded empty cell", () => {
    const state = stateOf([
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(state, RIGHT);
    // After the slide the lone tile sits at index 3; the spawn picks among the other 15 cells.
    const free = Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== 3);
    const pick = rngInt(state.rng, free.length);
    const roll = rngInt(pick.state, SAND_ONE_IN);
    const at = free[pick.value] as number;
    expect(step.state.board[3]).toBe(1);
    expect(step.state.board[at]).toBe(roll.value === 0 ? 2 : 1);
    expect(step.state.board.filter((c) => c !== 0)).toHaveLength(2);
    expect(step.state.rng).toBe(roll.state);
    expect(of(step.events, "spawn")).toEqual([
      { type: "spawn", at, tier: roll.value === 0 ? 1 : 0 },
    ]);
  });

  it("spawns into the one cell a merge freed on an otherwise full board", () => {
    const state = stateOf([
      [5, 5, 6, 7],
      [1, 2, 3, 4],
      [2, 3, 4, 5],
      [3, 4, 5, 6],
    ]);
    const step = applyMove(state, LEFT);
    expect(step.state.board.filter((c) => c === 0)).toHaveLength(0);
    expect(step.state.board.filter((c) => c !== 0)).toHaveLength(16);
  });

  it("does not mutate the state it is given", () => {
    const state = newGame(3);
    const copy = JSON.stringify(state);
    applyMove(state, legalMoves(state)[0] as number);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("catalyst cadence", () => {
  it("spawns instead of a material after moves 25, 50, 75 and 100, and at no other time", () => {
    const played = play(11, cornerBot, 120);
    expect(played.moves.length).toBeGreaterThanOrEqual(100);
    const catalystMoves: number[] = [];
    played.events.forEach((events, index) => {
      const moveNumber = index + 1;
      const catalysts = of(events, "catalyst");
      const spawns = of(events, "spawn");
      if (catalysts.length > 0) catalystMoves.push(moveNumber);
      // One spawn per move: either a material or the catalyst.
      expect(catalysts.length + spawns.length).toBe(1);
    });
    expect(catalystMoves).toEqual([25, 50, 75, 100]);
    expect(CATALYST_EVERY).toBe(25);
  });

  it("puts a catalyst tile on the board on that move", () => {
    const state = stateOf(
      [
        [1, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      { moves: 24 },
    );
    const step = applyMove(state, RIGHT);
    expect(step.state.moves).toBe(25);
    expect(step.state.board.filter((c) => c === C)).toHaveLength(1);
    expect(step.state.board.filter((c) => c === 1)).toHaveLength(1);
    expect(of(step.events, "spawn")).toEqual([]);
    const at = step.state.board.indexOf(C);
    expect(of(step.events, "catalyst")).toEqual([{ type: "catalyst", at }]);
    // Only the cell is drawn (no tier), so the generator advanced once.
    const free = Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== 3);
    const pick = rngInt(state.rng, free.length);
    expect(at).toBe(free[pick.value]);
    expect(step.state.rng).toBe(pick.state);
  });

  it("counts down to the next catalyst", () => {
    expect(movesUntilCatalyst(newGame(1))).toBe(25);
    expect(
      movesUntilCatalyst(
        stateOf(
          [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          { moves: 24 },
        ),
      ),
    ).toBe(1);
    expect(
      movesUntilCatalyst(
        stateOf(
          [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          { moves: 25 },
        ),
      ),
    ).toBe(25);
    expect(
      movesUntilCatalyst(
        stateOf(
          [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          { moves: 30 },
        ),
      ),
    ).toBe(20);
  });

  it("still finds a cell on a board that was full before the move", () => {
    const state = stateOf(
      [
        [5, 5, 6, 7],
        [1, 2, 3, 4],
        [2, 3, 4, 5],
        [3, 4, 5, 6],
      ],
      { moves: 49 },
    );
    const step = applyMove(state, LEFT);
    // The merge freed exactly the last cell of row 0, and the catalyst lands there.
    expect(step.state.board[3]).toBe(C);
    expect(step.state.board.slice(0, 3)).toEqual([6, 6, 7]);
    expect(step.state.moves).toBe(50);
  });

  it("upgrades the tile it merges with one tier, scores it, counts it and records the discovery", () => {
    const state = stateOf([
      [1, C, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(state, LEFT);
    expect(step.state.board[0]).toBe(2);
    expect(step.state.board.includes(C)).toBe(false);
    expect(step.state.score).toBe(10);
    expect(step.state.catalysts).toBe(1);
    expect(of(step.events, "merge")).toEqual([
      { type: "merge", at: 0, tier: 1, catalyst: true, points: 10 },
    ]);
    expect(of(step.events, "discover")).toContainEqual({ type: "discover", tier: 1 });
    expect(step.state.discovered & 0b10).toBe(0b10);
  });

  it("does nothing special for a catalyst tile on a pair of equal materials", () => {
    const state = stateOf([
      [3, 3, C, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(state, LEFT);
    expect(step.state.board.slice(0, 2)).toEqual([4, C]);
    expect(step.state.catalysts).toBe(0);
  });

  it("is used up by the last material without raising it", () => {
    const state = stateOf(
      [
        [12, C, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      { top: 11 },
    );
    const step = applyMove(state, LEFT);
    expect(step.state.board[0]).toBe(12);
    expect(step.state.score).toBe(CATALYST_CAP_BONUS);
    expect(step.state.catalysts).toBe(1);
    expect(step.state.top).toBe(11);
    expect(of(step.events, "win")).toEqual([]);
  });

  it("two catalysts on the board both wait for a material", () => {
    const state = stateOf([
      [C, C, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 1],
    ]);
    const step = applyMove(state, UP);
    expect(step.state.board.filter((c) => c === C)).toHaveLength(2);
  });
});

describe("discovery tracking", () => {
  it("emits a discover event only the first time a tier is forged in a game", () => {
    const board = [
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const first = applyMove(stateOf(board), LEFT);
    expect(of(first.events, "discover")).toContainEqual({ type: "discover", tier: 1 });
    expect(first.state.discovered & 0b10).toBe(0b10);

    const again = applyMove(stateOf(board, { discovered: 0b11 }), LEFT);
    expect(
      of(again.events, "discover").filter((e) => e.type === "discover" && e.tier === 1),
    ).toEqual([]);
    expect(again.state.discovered).toBe(0b11 | again.state.discovered);
  });

  it("reports a discovered spawn too", () => {
    let found = false;
    for (let seed = 0; seed < 200 && !found; seed += 1) {
      const start = stateOf(
        [
          [1, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        { rng: seed },
      );
      const step = applyMove(start, RIGHT);
      if (step.state.board.includes(2)) {
        found = true;
        expect(of(step.events, "discover")).toEqual([{ type: "discover", tier: 1 }]);
        expect(step.state.discovered).toBe(0b11);
      }
    }
    expect(found).toBe(true);
  });

  it("never lists a tier twice and keeps `top` equal to the highest tile", () => {
    const played = play(5);
    const seen = new Set<number>();
    for (const events of played.events) {
      for (const e of of(events, "discover")) {
        if (e.type !== "discover") continue;
        expect(seen.has(e.tier)).toBe(false);
        seen.add(e.tier);
      }
    }
    expect(bestOf(played.final)).toBe(played.final.top);
  });
});

describe("winning", () => {
  it("fires once when the last material is forged, and play continues", () => {
    const state = stateOf([
      [11, 11, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 1],
    ]);
    expect(hasWon(state)).toBe(false);
    const step = applyMove(state, LEFT);
    expect(of(step.events, "win")).toEqual([{ type: "win" }]);
    expect(hasWon(step.state)).toBe(true);
    expect(bestOf(step.state)).toBe(11);
    expect(isOver(step.state)).toBe(false);
    const next = applyMove(step.state, RIGHT);
    expect(of(next.events, "win")).toEqual([]);
  });

  it("can be won with a catalyst", () => {
    const state = stateOf([
      [11, C, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(of(applyMove(state, LEFT).events, "win")).toHaveLength(1);
  });
});

describe("game over", () => {
  it("is over exactly when no swipe changes the board", () => {
    const stuck = stateOf(STUCK_ROWS);
    expect(isOver(stuck)).toBe(true);
    expect(legalMoves(stuck)).toEqual([]);
  });

  it("is not over while one equal pair or one catalyst merge remains", () => {
    const pair = STUCK_ROWS.map((r) => [...r]);
    (pair[0] as number[])[1] = 3;
    (pair[0] as number[])[2] = 3;
    expect(isOver(stateOf(pair))).toBe(false);
    expect(legalMoves(stateOf(pair))).toEqual([RIGHT, LEFT]);

    const withCatalyst = STUCK_ROWS.map((r) => [...r]);
    (withCatalyst[2] as number[])[2] = C;
    expect(isOver(stateOf(withCatalyst))).toBe(false);
  });

  it("is over when a full board holds only the last material in pairs", () => {
    const rows = [
      [12, 11, 12, 11],
      [11, 12, 11, 12],
      [12, 11, 12, 11],
      [11, 12, 11, 12],
    ];
    expect(isOver(stateOf(rows))).toBe(true);
    expect(
      isOver(
        stateOf([
          [12, 12, 12, 12],
          [11, 10, 11, 10],
          [10, 11, 10, 11],
          [11, 10, 11, 10],
        ]),
      ),
    ).toBe(true);
    expect(
      isOver(
        stateOf([
          [12, 12, 12, 12],
          [11, 10, 11, 10],
          [10, 11, 10, 11],
          [11, 10, 11, 11],
        ]),
      ),
    ).toBe(false);
    expect(
      isOver(
        stateOf([
          [12, 12, 4, 5],
          [5, 4, 3, 2],
          [2, 3, 4, 5],
          [5, 4, 3, 2],
        ]),
      ),
    ).toBe(true);
  });

  it("never counts a catalyst as stuck while any material touches it", () => {
    const rows = [
      [C, C, 1, 2],
      [3, 4, 3, 4],
      [4, 3, 4, 3],
      [3, 4, 3, 4],
    ];
    expect(isOver(stateOf(rows))).toBe(false); // the catalyst above the 3 merges with it
    expect(isOver(stateOf(new Array(4).fill(new Array(4).fill(C))))).toBe(true); // catalysts alone cannot
  });

  it("announces the end on the move that causes it, and then refuses every move", () => {
    let ended = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const played = play(seed);
      const last = played.events[played.events.length - 1] as ForgeEvent[];
      expect(isOver(played.final)).toBe(true);
      expect(of(last, "over")).toEqual([{ type: "over" }]);
      for (const events of played.events.slice(0, -1)) expect(of(events, "over")).toEqual([]);
      for (const move of [0, 1, 2, 3])
        expect(() => applyMove(played.final, move)).toThrow(IllegalMoveError);
      ended += 1;
    }
    expect(ended).toBe(20);
  });
});

describe("illegal moves", () => {
  const state = stateOf([
    [1, 2, 3, 4],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);

  it("rejects a swipe where nothing slides", () => {
    expect(() => applyMove(state, UP)).toThrow(IllegalMoveError);
    expect(() => applyMove(state, LEFT)).toThrow("nothing slides");
  });

  it("rejects anything that is not a direction code", () => {
    for (const bad of [-1, 4, 0.5, Number.NaN, Infinity, "0", null, undefined, {}, [0], true]) {
      expect(() => applyMove(state, bad as never)).toThrow(IllegalMoveError);
    }
  });
});

describe("scoring", () => {
  it("adds the points of every merge of the swipe", () => {
    const state = stateOf([
      [1, 1, 2, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(state, LEFT);
    expect(step.state.score).toBe(10 + 30);
    expect(of(step.events, "merge")).toHaveLength(2);
  });
});
