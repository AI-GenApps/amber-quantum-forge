import { describe, expect, it } from "vitest";
import { canSlide, finishMove, linesFor, sameCells, slide } from "../src/board";
import { parseRows, rowsOf } from "../src/index";
import { D, L, R, U } from "./helpers";

const run = (rows: string[], direction: number) => {
  const size = rows.length;
  const slid = slide(parseRows(rows, size), size, direction);
  const done = finishMove(slid, size, 10, 30);
  return { rows: rowsOf(done.cells, size), slid, done };
};

describe("lines", () => {
  it("start at the edge the tiles slide towards", () => {
    expect(linesFor(3, L)[0]).toEqual([0, 1, 2]);
    expect(linesFor(3, R)[0]).toEqual([2, 1, 0]);
    expect(linesFor(3, U)[0]).toEqual([0, 3, 6]);
    expect(linesFor(3, D)[0]).toEqual([6, 3, 0]);
    expect(linesFor(4, L)).toHaveLength(4);
  });
});

describe("sliding and merging", () => {
  it("compacts tiles towards the swipe edge in all four directions", () => {
    expect(run(["..1.", "....", "....", "...."], L).rows[0]).toBe("1...");
    expect(run(["..1.", "....", "....", "...."], R).rows[0]).toBe("...1");
    expect(run(["....", "....", "....", "..1."], U).rows[0]).toBe("..1.");
    expect(run(["..1.", "....", "....", "...."], D).rows[3]).toBe("..1.");
  });

  it("merges two equal tiles into the next tier at the front cell and pays its points", () => {
    const { rows, slid } = run(["1.1.", "....", "....", "...."], L);
    expect(rows[0]).toBe("2...");
    expect(slid.points).toBe(6);
    expect(slid.mergeCells).toEqual([0]);
    expect(slid.events).toContainEqual({
      type: "merge",
      cell: 0,
      tier: 2,
      points: 6,
      from: [0, 2],
    });
  });

  it("merges each tile at most once per move", () => {
    expect(run(["1111", "....", "....", "...."], L).rows[0]).toBe("22..");
    expect(run(["2112", "....", "....", "...."], L).rows[0]).toBe("222.");
    expect(run(["1121", "....", "....", "...."], L).rows[0]).toBe("221.");
  });

  it("does not merge different tiers and reports plain slides", () => {
    const { rows, slid } = run([".12.", "....", "....", "...."], L);
    expect(rows[0]).toBe("12..");
    expect(slid.events).toEqual([
      { type: "slide", from: 1, to: 0, tier: 1 },
      { type: "slide", from: 2, to: 1, tier: 2 },
    ]);
  });

  it("merges tier 11 into the top tier but never merges the top tier", () => {
    expect(run(["bb..", "....", "....", "...."], L).rows[0]).toBe("c...");
    expect(run(["cc..", "....", "....", "...."], L).rows[0]).toBe("cc..");
  });

  it("keeps a board unchanged when nothing can move", () => {
    const cells = parseRows(["1212", "2121", "1212", "2121"], 4);
    for (const d of [U, R, D, L]) expect(canSlide(cells, 4, d)).toBe(false);
    expect(sameCells(cells, cells.slice())).toBe(true);
    expect(sameCells(cells, [1])).toBe(false);
  });
});

describe("stones", () => {
  it("never move and tiles never cross them", () => {
    expect(run(["1#1.", "....", "....", "...."], L).rows[0]).toBe("1#1.");
    expect(run([".1#.", "....", "....", "...."], L).rows[0]).toBe("1.#.");
    expect(run(["1.#.", "....", "....", "...."], R).rows[0]).toBe(".1#.");
  });

  it("cut a line into independent segments", () => {
    const five = (row: string) => run([row, ".....", ".....", ".....", "....."], L).rows[0];
    expect(five(".1#1.")).toBe("1.#1.");
    expect(five("..#.1")).toBe("..#1.");
  });

  it("never merge across a stone", () => {
    expect(run(["1.#1", "....", "....", "...."], L).rows[0]).toBe("1.#1");
    expect(run(["1.1#", "....", "....", "...."], L).rows[0]).toBe("2..#");
  });
});

describe("ice", () => {
  it("blocks tiles like a stone", () => {
    expect(run(["1*1.", "....", "....", "...."], L).rows[0]).toBe("1*1.");
    expect(run([".1*.", "....", "....", "...."], L).rows[0]).toBe("1.*.");
  });

  it("melts at the end of the move when a merge happens next to it", () => {
    const { rows, done } = run(["1.1*", "....", "....", "...."], R);
    expect(rows[0]).toBe("..2.");
    expect(done.events).toEqual([{ type: "iceBreak", cell: 3 }]);
    expect(done.points).toBe(6 + 10);
  });

  it("melts from a merge above and below it", () => {
    const { rows, done } = run(["*...", "1.1.", "*...", "...."], L);
    expect(rows).toEqual(["....", "2...", "....", "...."]);
    expect(done.events).toEqual([
      { type: "iceBreak", cell: 0 },
      { type: "iceBreak", cell: 8 },
    ]);
  });

  it("does not melt when the tiles only slide", () => {
    expect(run(["..1*", "....", "....", "...."], R).rows[0]).toBe("..1*");
    expect(run([".1.*", "....", "....", "...."], R).rows[0]).toBe("..1*");
  });

  it("does not melt for a merge two cells away or on the diagonal", () => {
    expect(run(["1.1.", "....", "*...", "...."], L).rows[2]).toBe("*...");
    expect(run(["1.1.", ".*..", "....", "...."], L).rows[1]).toBe(".*..");
  });

  it("stays solid for the whole move, so tiles stop in front of it and only then it melts", () => {
    const { rows, slid } = run(["*...", "1...", "1...", "...."], U);
    expect(slid.cells[0]).toBe(21);
    expect(rows).toEqual(["....", "2...", "....", "...."]);
  });
});

describe("locks and keys", () => {
  it("a lock blocks tiles like a stone", () => {
    expect(run(["L.1.", "....", "....", "...."], L).rows[0]).toBe("L1..");
    expect(run(["1L1.", "....", "....", "...."], L).rows[0]).toBe("1L1.");
  });

  it("a key slides like a tile and uses itself up on a lock at the front", () => {
    const { rows, slid, done } = run(["L.K.", "....", "....", "...."], L);
    expect(rows[0]).toBe("....");
    expect(slid.openedLocks).toEqual([0]);
    expect(done.events).toEqual([]);
    expect(slid.events).toContainEqual({ type: "lockOpen", cell: 0, keyFrom: 2 });
    expect(done.points).toBe(30);
  });

  it("works in every direction", () => {
    expect(run([".K.L", "....", "....", "...."], R).rows[0]).toBe("....");
    expect(run(["..L.", "....", "....", "..K."], U).rows[0]).toBe("....");
    expect(run(["..K.", "....", "....", "..L."], D).rows[3]).toBe("....");
  });

  it("opens an adjacent lock on the next swipe too", () => {
    expect(run(["LK..", "....", "....", "...."], L).rows[0]).toBe("....");
  });

  it("does nothing when a tile stands between the key and the lock", () => {
    expect(run(["L1K.", "....", "....", "...."], L).rows[0]).toBe("L1K.");
    expect(run(["L1.K", "....", "....", "...."], L).rows[0]).toBe("L1K.");
  });

  it("does not open a lock for a key that is not at the front of its segment", () => {
    expect(run(["L.1K", "....", "....", "...."], L).rows[0]).toBe("L1K.");
  });

  it("never merges a key with a tile and a key splits equal tiles", () => {
    expect(run(["1K1.", "....", "....", "...."], L).rows[0]).toBe("1K1.");
    expect(run(["K.1.", "....", "....", "...."], L).rows[0]).toBe("K1..");
  });

  it("leaves the tiles behind a used key where they are this move", () => {
    expect(run(["L.K1", "....", "....", "...."], L).rows[0]).toBe("..1.");
  });

  it("opens two locks in two lines in one move", () => {
    const { rows } = run(["LK..", "LK..", "....", "...."], L);
    expect(rows.slice(0, 2)).toEqual(["....", "...."]);
  });

  it("does not open a lock for a key beyond a stone", () => {
    expect(run(["L#K.", "....", "....", "...."], L).rows[0]).toBe("L#K.");
  });
});
