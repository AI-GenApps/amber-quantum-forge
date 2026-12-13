import { dailySeed, legalMoves, levelSeed, type State } from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import {
  canUndoNow,
  endRun,
  finalState,
  isFinished,
  play,
  restoreSession,
  type Session,
  snapshotOf,
  startSession,
  stateOfSession,
  UNDO_LIMIT,
  undoMove,
  undosLeft,
} from "../src/model/session";

/** Plays the first legal swipe `count` times. */
const playMoves = (session: Session, count: number): Session => {
  let current = session;
  for (let i = 0; i < count; i += 1) {
    const move = legalMoves(stateOfSession(current))[0];
    if (move === undefined) break;
    const step = play(current, move);
    if (!step) break;
    current = step.session;
  }
  return current;
};

const sameState = (a: State, b: State): void => {
  expect(a.cells).toEqual(b.cells);
  expect(a.score).toBe(b.score);
  expect(a.moves).toBe(b.moves);
  expect(a.rng).toBe(b.rng);
  expect(a.status).toBe(b.status);
};

describe("session", () => {
  it("round trips through a snapshot (resume after reload)", () => {
    for (const [options, seed] of [
      [{ mode: "level", level: 7 }, levelSeed(7)],
      [{ mode: "endless", size: 5 }, 424242],
      [{ mode: "daily" }, dailySeed("2026-12-13")],
    ] as const) {
      const session = playMoves(
        startSession(options, seed, options.mode === "daily" ? "2026-12-13" : ""),
        25,
      );
      const stored = JSON.parse(JSON.stringify(snapshotOf(session)));
      const restored = restoreSession(stored);
      expect(restored).not.toBeNull();
      sameState(stateOfSession(restored as Session), stateOfSession(session));
      expect((restored as Session).history.moves).toEqual(session.history.moves);
    }
  });

  it("restores the undo budget and the undo stack", () => {
    let session = playMoves(startSession({ mode: "endless", size: 4 }, 9), 6);
    session = undoMove(undoMove(session));
    expect(session.undosUsed).toBe(2);
    const restored = restoreSession(snapshotOf(session)) as Session;
    expect(undosLeft(restored)).toBe(UNDO_LIMIT - 2);
    expect(restored.history.past.length).toBe(session.history.past.length);
    sameState(stateOfSession(undoMove(restored)), stateOfSession(undoMove(session)));
  });

  it("refuses snapshots that do not replay", () => {
    const good = snapshotOf(playMoves(startSession({ mode: "endless", size: 4 }, 5), 5));
    expect(restoreSession({ ...good, moves: "9999" })).toBeNull();
    expect(restoreSession({ ...good, moves: "not moves!" })).toBeNull();
    expect(restoreSession({ ...good, options: { mode: "level", level: 99 } })).toBeNull();
  });

  it("limits undo and never allows it on the daily board", () => {
    let session = playMoves(startSession({ mode: "endless", size: 4 }, 3), 12);
    for (let i = 0; i < UNDO_LIMIT; i += 1) {
      expect(canUndoNow(session)).toBe(true);
      const before = session.history.moves.length;
      session = undoMove(session);
      expect(session.history.moves.length).toBe(before - 1);
    }
    expect(undosLeft(session)).toBe(0);
    expect(canUndoNow(session)).toBe(false);
    expect(undoMove(session)).toBe(session);
    const daily = playMoves(
      startSession({ mode: "daily" }, dailySeed("2026-12-13"), "2026-12-13"),
      5,
    );
    expect(undosLeft(daily)).toBe(0);
    expect(canUndoNow(daily)).toBe(false);
    expect(undoMove(daily)).toBe(daily);
  });

  it("ends a run on purpose and counts the score", () => {
    const session = playMoves(startSession({ mode: "endless", size: 4 }, 3), 10);
    expect(isFinished(session)).toBe(false);
    const ended = endRun(session);
    expect(isFinished(ended)).toBe(true);
    expect(play(ended, 0)).toBeNull();
    expect(finalState(ended).status).toBe("stuck");
    expect(finalState(ended).score).toBe(stateOfSession(session).score);
    expect(restoreSession(snapshotOf(ended))?.ended).toBe(true);
  });

  it("refuses an illegal swipe without changing anything", () => {
    const session = startSession({ mode: "level", level: 1 }, levelSeed(1));
    const illegal = [0, 1, 2, 3].find(
      (move) => !legalMoves(stateOfSession(session)).includes(move),
    );
    if (illegal !== undefined) expect(play(session, illegal)).toBeNull();
    expect(play(session, 7)).toBeNull();
  });
});
