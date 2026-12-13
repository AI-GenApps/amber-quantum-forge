import { describe, expect, it } from "vitest";
import {
  applyMove,
  canUndo,
  canUndoIn,
  dailyOptions,
  type History,
  legalMoves,
  newGame,
  pushHistory,
  replay,
  startHistory,
  UNDO_DEPTH,
  undo,
} from "../src/index";

const play = (history: History, count: number): History => {
  let h = history;
  for (let i = 0; i < count; i += 1) {
    const move = legalMoves(h.present)[0] as number;
    h = pushHistory(h, move, applyMove(h.present, move).state);
  }
  return h;
};

describe("undo", () => {
  it("steps back one move at a time and drops the move from the list", () => {
    const start = newGame(3);
    const h = play(startHistory(start), 4);
    expect(h.moves).toHaveLength(4);
    expect(canUndo(h)).toBe(true);
    const back = undo(undo(h));
    expect(back.moves).toEqual(h.moves.slice(0, 2));
    expect(back.present).toEqual(play(startHistory(start), 2).present);
    expect(canUndo(startHistory(start))).toBe(false);
    expect(undo(startHistory(start)).present).toBe(start);
  });

  it("is not part of the replay: the replayed moves are the ones still on the stack", () => {
    const h = undo(play(startHistory(newGame(8)), 6));
    expect(replay(8, h.moves, {})).toMatchObject({
      valid: true,
      score: h.present.score,
      movesCount: 5,
    });
  });

  it("is refused on the daily board", () => {
    const h = play(startHistory(newGame(8, dailyOptions)), 3);
    expect(canUndoIn(h.present)).toBe(false);
    expect(canUndo(h)).toBe(false);
    expect(undo(h)).toBe(h);
  });

  it("is allowed in campaign levels and endless play, and keeps a bounded depth", () => {
    expect(canUndoIn(newGame(1, { mode: "level", level: 1 }))).toBe(true);
    const h = play(startHistory(newGame(2)), UNDO_DEPTH + 5);
    expect(h.past).toHaveLength(UNDO_DEPTH);
    expect(h.moves).toHaveLength(UNDO_DEPTH + 5);
  });
});
