import { describe, expect, it } from "vitest";
import { drawMove, move } from "../src/moves";
import {
  canRedo,
  canUndo,
  playMove,
  redo,
  restart,
  startSession,
  undo,
  useHint,
} from "../src/session";
import { defaultOptions } from "../src/types";

const KLONDIKE = defaultOptions("klondike");

describe("session", () => {
  it("starts empty with nothing to undo or redo", () => {
    const session = startSession({ options: KLONDIKE, seed: 1 });
    expect(canUndo(session)).toBe(false);
    expect(canRedo(session)).toBe(false);
    expect(undo(session)).toBe(session);
    expect(redo(session)).toBe(session);
  });

  it("refuses an illegal move without changing the session", () => {
    const session = startSession({ options: KLONDIKE, seed: 1 });
    expect(playMove(session, move("wf"))).toBeNull();
  });

  it("logs moves, undoes, redoes and clears redo after a new move", () => {
    let session = startSession({ options: KLONDIKE, seed: 1 });
    session = playMove(session, drawMove()) ?? session;
    session = playMove(session, drawMove()) ?? session;
    expect(session.log).toHaveLength(2);
    session = undo(session);
    expect(session.log).toHaveLength(1);
    expect(canRedo(session)).toBe(true);
    session = redo(session);
    expect(session.log).toHaveLength(2);
    session = undo(undo(session));
    session = playMove(session, drawMove()) ?? session;
    expect(canRedo(session)).toBe(false);
    expect(session.undos).toBe(3);
  });

  it("restarts the same deal and keeps hint and undo counts", () => {
    let session = startSession({ options: KLONDIKE, seed: 3 });
    session = useHint(playMove(session, drawMove()) ?? session);
    const again = restart(undo(session));
    expect(again.log).toEqual([]);
    expect(again.hints).toBe(1);
    expect(again.undos).toBe(1);
    expect(again.state.moves).toBe(0);
  });
});
