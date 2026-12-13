import { core, UNDO_LIMIT } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import {
  newSession,
  restoreSession,
  savedRunOf,
  sessionCanUndo,
  tryMove,
  tryUndo,
} from "../src/state/session";
import { parseRun } from "../src/state/types";

const play = (session: ReturnType<typeof newSession>, count: number) => {
  let current = session;
  for (let step = 0; step < count; step += 1) {
    const move = core.legalMoves(current.run.state)[step % 2];
    const outcome = tryMove(current, move ?? (core.legalMoves(current.run.state)[0] as number));
    if (!outcome) break;
    current = outcome.session;
  }
  return current;
};

describe("session", () => {
  it("round-trips through the saved run: resume rebuilds the same game", () => {
    const played = play(newSession("classic", 777), 40);
    const saved = savedRunOf(played);
    const restored = restoreSession("classic", null, saved);
    expect(restored.run.state).toEqual(played.run.state);
    expect(restored.run.moves).toEqual(played.run.moves);
    expect(restored.run.undosLeft).toBe(played.run.undosLeft);
    expect(savedRunOf(restored)).toEqual(saved);
    expect(parseRun(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it("keeps undo working after a resume and counts the undos left", () => {
    const played = play(newSession("classic", 5), 12);
    const resumed = restoreSession("classic", null, savedRunOf(played));
    const undone = tryUndo(resumed);
    expect(undone).not.toBeNull();
    expect(undone?.run.undosLeft).toBe(UNDO_LIMIT - 1);
    expect(undone?.run.moves.length).toBe(11);
    const again = restoreSession("classic", null, savedRunOf(undone as typeof resumed));
    expect(again.run.undosLeft).toBe(UNDO_LIMIT - 1);
    expect(again.run.state).toEqual(undone?.run.state);
  });

  it("gives three undos in classic and none in the daily board", () => {
    let session = play(newSession("classic", 9), 10);
    for (let used = 0; used < UNDO_LIMIT; used += 1) {
      const next = tryUndo(session);
      expect(next).not.toBeNull();
      session = next as typeof session;
    }
    expect(sessionCanUndo(session)).toBe(false);
    expect(tryUndo(session)).toBeNull();
    const daily = play(newSession("daily", core.dailySeed("2026-12-13"), "2026-12-13"), 10);
    expect(daily.run.undosLeft).toBe(0);
    expect(tryUndo(daily)).toBeNull();
  });

  it("returns null for a swipe that moves nothing", () => {
    const session = newSession("classic", 3);
    const illegal = [0, 1, 2, 3].filter(
      (move) => !core.legalMoves(session.run.state).includes(move),
    );
    for (const move of illegal) expect(tryMove(session, move)).toBeNull();
  });

  it("rejects stored runs that are damaged", () => {
    expect(parseRun(null)).toBeNull();
    expect(parseRun({ seed: -1, moves: "", undosLeft: 3 })).toBeNull();
    expect(parseRun({ seed: 1, moves: "!!", undosLeft: 3 })).toBeNull();
    expect(parseRun({ seed: 1, moves: "", undosLeft: 9 })).toBeNull();
    expect(parseRun({ seed: 1, moves: "A", undosLeft: 3 })?.moves === "A").toBe(
      core.replay(1, [0]).valid,
    );
  });
});
