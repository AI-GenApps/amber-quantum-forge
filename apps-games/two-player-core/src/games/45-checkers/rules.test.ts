import { describe, expect, it } from "vitest";
import { columnOf, jumpedSquare, linkOf, rowOf, squareAt } from "./geometry";
import { fresh, play, position, randomPosition } from "./helpers.testkit";
import { core, metadata } from "./index";
import { countPieces, hopKey, hopsFor, jumpsFrom, playHop, QUIET_LIMIT } from "./rules";
import { turnsOf } from "./turns";

const rng = { rng: undefined as never };
const hop = (from: number, to: number) => ({ from, to });
/** The dark square at (row, column) as seat 1 sees the board. */
const sq = (row: number, column: number): number => squareAt(row, column);
/** A hop between two (row, column) squares. */
const go = (row: number, column: number, toRow: number, toColumn: number) =>
  hop(sq(row, column), sq(toRow, toColumn));
const EMPTY = [
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
  "........",
];
/** A board with `pieces` placed at (row, column): [row, column, "r" | "R" | "b" | "B"]. */
const put = (
  pieces: readonly (readonly [number, number, string])[],
  turn: "p1" | "p2" = "p1",
  extra: Parameters<typeof position>[2] = {},
) => {
  const rows = EMPTY.map((row) => [...row]);
  for (const [r, c, ch] of pieces) (rows[r] as string[])[c] = ch;
  return position(
    rows.map((row) => row.join("")),
    turn,
    extra,
  );
};

describe("45 checkers: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("45-checkers");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 45,
      slug: "checkers",
      name: "Checkers",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("starts with 12 pieces each on the dark squares and the first seat to move", () => {
    const state = fresh("p2");
    expect(countPieces(state, "p1")).toBe(12);
    expect(countPieces(state, "p2")).toBe(12);
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 12, p2: 12 });
    expect(state.squares.slice(0, 12).every((piece) => piece === 3)).toBe(true);
    expect(state.squares.slice(20).every((piece) => piece === 1)).toBe(true);
    expect(state.squares.slice(12, 20).every((piece) => piece === 0)).toBe(true);
  });

  it("has no hidden data: the view is the state plus the seat", () => {
    const state = fresh();
    expect(core.view(state, "p2")).toEqual({ ...state, you: "p2" });
  });

  it("opens with seven legal steps for each seat", () => {
    expect(core.legalActions?.(fresh("p1"), "p1")).toHaveLength(7);
    expect(core.legalActions?.(fresh("p2"), "p2")).toHaveLength(7);
    expect(core.legalActions?.(fresh("p1"), "p2")).toEqual([]);
  });
});

describe("45 checkers: the board", () => {
  it("makes the near-left corner of both seats a dark square", () => {
    expect(squareAt(7, 0)).toBe(28);
    expect(squareAt(0, 7)).toBe(3);
    expect(squareAt(0, 0)).toBe(-1);
    expect(squareAt(-1, 1)).toBe(-1);
    expect(squareAt(1, 8)).toBe(-1);
  });

  it("numbers squares row by row and maps them back", () => {
    for (let square = 0; square < 32; square += 1) {
      expect(squareAt(rowOf(square), columnOf(square))).toBe(square);
    }
  });

  it("links squares diagonally and finds the square jumped over", () => {
    expect(linkOf(sq(6, 3), 0)).toEqual({ step: sq(5, 2), jump: sq(4, 1) });
    expect(linkOf(sq(6, 3), 3)).toEqual({ step: sq(7, 4), jump: -1 });
    expect(linkOf(sq(7, 0), 2)).toEqual({ step: -1, jump: -1 });
    expect(jumpedSquare(sq(6, 3), sq(4, 1))).toBe(sq(5, 2));
    expect(jumpedSquare(sq(6, 3), sq(5, 2))).toBe(-1);
    expect(linkOf(99, 0)).toEqual({ step: -1, jump: -1 });
  });
});

describe("45 checkers: steps", () => {
  it("moves a man one square forward and hands the turn over", () => {
    const next = play([hop(21, 17)]);
    expect(next.squares[21]).toBe(0);
    expect(next.squares[17]).toBe(1);
    expect(next.turn).toBe("p2");
    expect(next.last).toEqual({ from: 21, to: 17, captured: -1 });
    expect(next.quiet).toBe(0);
  });

  it("does not let a man step backwards or sideways", () => {
    const state = position([
      "........",
      "........",
      "........",
      "........",
      "...r....",
      "........",
      "........",
      "........",
    ]);
    const hops = hopsFor(state, "p1");
    expect(hops.every((entry) => rowOf(entry.to) === rowOf(entry.from) - 1)).toBe(true);
    expect(hops).toHaveLength(2);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    core.apply(state, "p1", hop(21, 17), rng);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("45 checkers: captures", () => {
  // Red man at (5,2), blue man at (4,3), the landing square (3,4) empty.
  const base = () =>
    put([
      [5, 2, "r"],
      [4, 3, "b"],
    ]);

  it("jumps a rival piece diagonally, removes it and ends the turn", () => {
    const state = base();
    expect(hopsFor(state, "p1")).toEqual([go(5, 2, 3, 4)]);
    const next = core.apply(state, "p1", go(5, 2, 3, 4), rng);
    expect(next.squares[sq(4, 3)]).toBe(0);
    expect(next.squares[sq(3, 4)]).toBe(1);
    expect(next.last).toEqual({ ...go(5, 2, 3, 4), captured: sq(4, 3) });
    expect(next.chain).toBeNull();
    expect(next.turn).toBe("p2");
  });

  it("forces a capture: steps are not legal while a jump exists", () => {
    const state = put([
      [5, 2, "r"],
      [6, 5, "r"],
      [4, 3, "b"],
    ]);
    const hops = core.legalActions?.(state, "p1") ?? [];
    expect(hops).toEqual([go(5, 2, 3, 4)]);
    expect(core.isLegal(state, "p1", go(6, 5, 5, 4))).toBe(false);
    expect(core.isLegal(state, "p1", go(5, 2, 4, 1))).toBe(false);
  });

  it("keeps the turn and the same piece through a chain of jumps", () => {
    const state = put([
      [5, 2, "r"],
      [4, 3, "b"],
      [2, 3, "b"],
    ]);
    const first = core.apply(state, "p1", go(5, 2, 3, 4), rng);
    expect(first.turn).toBe("p1");
    expect(first.chain).toBe(sq(3, 4));
    expect(core.actor(first)).toBe("p1");
    expect(core.legalActions?.(first, "p1")).toEqual([go(3, 4, 1, 2)]);
    expect(core.isLegal(first, "p1", go(5, 2, 4, 1))).toBe(false);
    const second = core.apply(first, "p1", go(3, 4, 1, 2), rng);
    expect(second.chain).toBeNull();
    expect(second.turn).toBe("p2");
    expect(countPieces(second, "p2")).toBe(0);
  });

  it("lets a seat choose among captures", () => {
    const state = put([
      [4, 3, "r"],
      [3, 2, "b"],
      [3, 4, "b"],
    ]);
    expect(hopsFor(state, "p1")).toEqual([go(4, 3, 2, 1), go(4, 3, 2, 5)]);
  });

  it("does not let a man jump backwards, but a king may jump any way", () => {
    const man = put([
      [4, 3, "r"],
      [5, 2, "b"],
    ]);
    expect(jumpsFrom(man.squares, sq(4, 3))).toEqual([]);
    const king = put([
      [4, 3, "R"],
      [5, 2, "b"],
    ]);
    expect(jumpsFrom(king.squares, sq(4, 3))).toEqual([go(4, 3, 6, 1)]);
  });

  it("does not jump a friendly piece or onto an occupied square", () => {
    const state = put([
      [5, 2, "r"],
      [4, 3, "b"],
      [3, 4, "b"],
      [6, 3, "r"],
    ]);
    expect(jumpsFrom(state.squares, sq(5, 2))).toEqual([]);
    expect(jumpsFrom(state.squares, sq(6, 3))).toEqual([]);
    expect(
      hopsFor(state, "p1").every((entry) => Math.abs(rowOf(entry.to) - rowOf(entry.from)) === 1),
    ).toBe(true);
  });
});

describe("45 checkers: kings", () => {
  it("crowns a man that steps onto the far row, and the king then moves both ways", () => {
    const state = put([
      [1, 2, "r"],
      [6, 5, "b"],
    ]);
    const crowned = core.apply(state, "p1", go(1, 2, 0, 1), rng);
    expect(crowned.squares[sq(0, 1)]).toBe(2);
    expect(crowned.turn).toBe("p2");
    expect(hopsFor({ ...crowned, turn: "p1" }, "p1")).toEqual([go(0, 1, 1, 0), go(0, 1, 1, 2)]);
  });

  it("crowns seat 2's man on row 7", () => {
    const state = put(
      [
        [6, 3, "b"],
        [1, 0, "r"],
      ],
      "p2",
    );
    const crowned = core.apply(state, "p2", go(6, 3, 7, 4), rng);
    expect(crowned.squares[sq(7, 4)]).toBe(4);
  });

  it("ends a jump that reaches the far row there, crowning the man, even when a jump would follow", () => {
    // red man (2,5) jumps blue (1,4) onto (0,3); as a king it could jump blue (1,2) next, but the move ends
    const state = put([
      [2, 5, "r"],
      [1, 4, "b"],
      [1, 2, "b"],
      [7, 6, "b"],
    ]);
    const next = core.apply(state, "p1", go(2, 5, 0, 3), rng);
    expect(next.squares[sq(0, 3)]).toBe(2);
    expect(jumpsFrom(next.squares, sq(0, 3))).toEqual([go(0, 3, 2, 1)]);
    expect(next.chain).toBeNull();
    expect(next.turn).toBe("p2");
  });

  it("moves a king one square in every direction but does not fly", () => {
    const state = put([
      [3, 4, "R"],
      [7, 6, "b"],
    ]);
    const hops = hopsFor(state, "p1");
    expect(hops).toHaveLength(4);
    expect(hops.every((entry) => Math.abs(rowOf(entry.to) - rowOf(entry.from)) === 1)).toBe(true);
  });
});

describe("45 checkers: illegal input", () => {
  const state = fresh();
  const bad = [
    hop(21, 21),
    hop(16, 12), // a square that is empty
    hop(8, 12), // the rival's piece
    hop(21, 25), // a backward step
    hop(21, 14), // not a diagonal neighbour
    hop(21, 32),
    hop(-1, 3),
    { from: 21.5, to: 17 },
    { from: "21", to: 17 },
    { from: 21 },
  ];
  it.each(bad)("rejects %j", (action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => playHop(state, "p1", action as never)).toThrow(/cannot play/);
  });

  it("rejects the wrong seat, null and a move after the round ended", () => {
    expect(core.isLegal(state, "p2", hop(8, 12))).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
    expect(hopKey({} as never)).toBe("invalid");
    const over = { ...state, winner: "p1" as const };
    expect(core.isLegal(over, "p1", hop(21, 17))).toBe(false);
    expect(hopsFor(over, "p1")).toEqual([]);
    expect(core.actor(over)).toBeNull();
  });
});

describe("45 checkers: the round result", () => {
  it("is won by the mover when the rival has no piece left", () => {
    const done = core.apply(
      put([
        [5, 2, "r"],
        [4, 3, "b"],
      ]),
      "p1",
      go(5, 2, 3, 4),
      rng,
    );
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(core.legalActions?.(done, "p2")).toEqual([]);
  });

  it("is won by the mover when the rival still has pieces but none can move", () => {
    // blue man in the corner (0,7) is blocked by reds at (1,6) and (2,5); the red man at (7,0) moves
    const state = put([
      [0, 7, "b"],
      [1, 6, "r"],
      [2, 5, "r"],
      [7, 0, "r"],
    ]);
    const done = core.apply(state, "p1", go(7, 0, 6, 1), rng);
    expect(countPieces(done, "p2")).toBe(1);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
  });

  it("is won by seat 2 as well", () => {
    const state = put(
      [
        [4, 3, "R"],
        [5, 2, "B"],
      ],
      "p2",
    );
    const done = core.apply(state, "p2", go(5, 2, 3, 4), rng);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
  });

  it("is a draw after 80 turns without a capture or a man move; king steps are what count", () => {
    const state = put(
      [
        [6, 1, "R"],
        [1, 6, "B"],
      ],
      "p1",
      { quiet: QUIET_LIMIT - 2 },
    );
    const one = core.apply(state, "p1", go(6, 1, 5, 0), rng);
    expect(one.quiet).toBe(QUIET_LIMIT - 1);
    expect(core.outcome(one)).toBeNull();
    const two = core.apply(one, "p2", go(1, 6, 2, 7), rng);
    expect(two.quiet).toBe(QUIET_LIMIT);
    expect(core.outcome(two)).toEqual({ winner: "draw" });
    expect(core.actor(two)).toBeNull();
  });

  it("resets the count on a man move and on a capture", () => {
    const man = put(
      [
        [7, 0, "r"],
        [0, 3, "B"],
      ],
      "p1",
      { quiet: 50 },
    );
    expect(core.apply(man, "p1", go(7, 0, 6, 1), rng).quiet).toBe(0);
    const capture = put(
      [
        [4, 3, "R"],
        [5, 2, "b"],
        [0, 3, "B"],
      ],
      "p1",
      { quiet: 50 },
    );
    expect(core.apply(capture, "p1", go(4, 3, 6, 1), rng).quiet).toBe(0);
  });

  it("never gets stuck: random games end by a win or the draw rule", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      expect(core.outcome(randomPosition(seed, 2000))).not.toBeNull();
    }
  });
});

describe("45 checkers: determinism and turns", () => {
  it("gives the same state for the same seed and the same moves", () => {
    expect(randomPosition(5, 30)).toEqual(randomPosition(5, 30));
    expect(randomPosition(5, 30)).not.toEqual(randomPosition(6, 30));
  });

  it("expands a jump chain into one turn", () => {
    const state = put([
      [5, 2, "r"],
      [4, 3, "b"],
      [2, 3, "b"],
    ]);
    const turns = turnsOf(state);
    expect(turns).toHaveLength(1);
    expect(turns[0]?.hops).toEqual([go(5, 2, 3, 4), go(3, 4, 1, 2)]);
    expect(turnsOf(state)).toBe(turns);
  });
});
