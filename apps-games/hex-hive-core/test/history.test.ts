import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  canUndo,
  legalMoves,
  newGame,
  play,
  replay,
  startHistory,
  UNDO_LIMIT,
  undo,
} from "../src/index";

describe("undo", () => {
  const first = (h: ReturnType<typeof startHistory>) => legalMoves(h.present)[0] as 0;

  it("takes a move back, restoring the generator so the same swipe spawns the same tile", () => {
    const start = startHistory(newGame(21));
    const a = play(start, first(start));
    expect(a.history.moves).toHaveLength(1);
    expect(canUndo(a.history)).toBe(true);
    const back = undo(a.history);
    expect(back.present).toEqual(start.present);
    expect(back.moves).toEqual([]);
    expect(back.undosLeft).toBe(UNDO_LIMIT - 1);
    expect(play(back, first(start)).history.present).toEqual(a.history.present);
  });

  it("keeps the replayed move list free of undone moves", () => {
    let h = startHistory(newGame(22));
    for (let i = 0; i < 6; i += 1) h = play(h, first(h)).history;
    h = undo(undo(h));
    h = play(h, first(h)).history;
    expect(h.moves).toHaveLength(5);
    expect(replay(22, h.moves)).toMatchObject({
      valid: true,
      movesCount: 5,
      score: h.present.score,
    });
  });

  it("limits undos and ignores an undo with nothing to take back", () => {
    const fresh = startHistory(newGame(23));
    expect(canUndo(fresh)).toBe(false);
    expect(undo(fresh)).toBe(fresh);
    let h = fresh;
    for (let i = 0; i < 8; i += 1) h = play(h, first(h)).history;
    for (let i = 0; i < UNDO_LIMIT; i += 1) h = undo(h);
    expect(h.undosLeft).toBe(0);
    expect(canUndo(h)).toBe(false);
    const stuck = undo(h);
    expect(stuck).toBe(h);
    expect(h.moves).toHaveLength(8 - UNDO_LIMIT);
    expect(startHistory(newGame(1), 0).undosLeft).toBe(0);
  });

  it("passes illegal moves through", () => {
    expect(() => play(startHistory(newGame(1)), 9 as never)).toThrow(IllegalMoveError);
  });
});
