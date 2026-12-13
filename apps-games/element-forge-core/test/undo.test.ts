import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  canUndo,
  legalMoves,
  playMove,
  replay,
  startRun,
  UNDO_LIMIT,
  undoMove,
} from "../src/index";
import { cornerBot } from "./helpers";

describe("undo (client side)", () => {
  it("starts with nothing to undo", () => {
    const run = startRun(4);
    expect(run.moves).toEqual([]);
    expect(canUndo(run)).toBe(false);
    expect(undoMove(run)).toBeNull();
    expect(UNDO_LIMIT).toBe(3);
  });

  it("steps back to the exact earlier state and drops the move from the replay", () => {
    let run = startRun(4);
    const start = run.state;
    const first = playMove(run, cornerBot(run.state, legalMoves(run.state)));
    run = first.run;
    expect(first.events.length).toBeGreaterThan(0);
    expect(run.moves).toHaveLength(1);
    const back = undoMove(run);
    expect(back?.state).toEqual(start);
    expect(back?.moves).toEqual([]);
    expect(back?.undosLeft).toBe(UNDO_LIMIT - 1);
  });

  it("allows only UNDO_LIMIT undos per game", () => {
    let run = startRun(9);
    for (let i = 0; i < 8; i += 1)
      run = playMove(run, cornerBot(run.state, legalMoves(run.state))).run;
    expect(run.past).toHaveLength(UNDO_LIMIT);
    let undone = 0;
    for (let next = undoMove(run); next; next = undoMove(run)) {
      run = next;
      undone += 1;
    }
    expect(undone).toBe(UNDO_LIMIT);
    expect(run.undosLeft).toBe(0);
    expect(run.moves).toHaveLength(5);
    expect(canUndo(run)).toBe(false);
  });

  it("keeps the submitted moves replayable after undos", () => {
    let run = startRun(6);
    for (let i = 0; i < 10; i += 1) {
      run = playMove(run, cornerBot(run.state, legalMoves(run.state))).run;
      if (i === 4) run = undoMove(run) ?? run;
    }
    const result = replay(6, run.moves);
    expect(result).toMatchObject({
      valid: true,
      movesCount: run.moves.length,
      score: run.state.score,
    });
  });

  it("refuses an illegal move without changing the run", () => {
    const run = startRun(4);
    expect(() => playMove(run, 7)).toThrow(IllegalMoveError);
  });
});
