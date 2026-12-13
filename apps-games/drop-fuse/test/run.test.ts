import { dailySeed, encodeMoves } from "@web-games/drop-fuse-core";
import { describe, expect, it } from "vitest";
import { canUndo, dropInto, restoreRun, startRun, undoRun } from "../src/game/run";
import { UNDOS_PER_GAME } from "../src/state/profile";

describe("run", () => {
  it("drops tiles and tracks the moves", () => {
    let run = startRun("classic", 7);
    const first = run.state.queue[0];
    const step = dropInto(run, 2);
    run = step.run;
    expect(run.moves).toEqual([2]);
    expect(run.state.cols[2]?.[0]).toBe(first);
    expect(step.events[0]?.type).toBe("drop");
  });

  it("undoes one drop at a time and blocks a second undo until a new move", () => {
    let run = startRun("classic", 7);
    expect(canUndo(run)).toBe(false);
    run = dropInto(run, 0).run;
    run = dropInto(run, 1).run;
    expect(canUndo(run)).toBe(true);
    run = undoRun(run);
    expect(run.moves).toEqual([0]);
    expect(run.session.undosLeft).toBe(UNDOS_PER_GAME - 1);
    expect(canUndo(run)).toBe(false);
    run = dropInto(run, 3).run;
    expect(canUndo(run)).toBe(true);
  });

  it("limits undo to three per game", () => {
    let run = startRun("classic", 11);
    for (let i = 0; i < UNDOS_PER_GAME; i += 1) {
      run = dropInto(run, 0).run;
      run = dropInto(run, 1).run;
      expect(canUndo(run)).toBe(true);
      run = undoRun(run);
    }
    run = dropInto(run, 2).run;
    expect(run.session.undosLeft).toBe(0);
    expect(canUndo(run)).toBe(false);
  });

  it("the undone state equals the state before the undone drop", () => {
    const base = dropInto(startRun("classic", 21), 4).run;
    const after = dropInto(base, 0).run;
    const back = undoRun(after);
    expect(back.state).toEqual(base.state);
  });

  it("restores a run from its seed and moves, and rejects tampered moves", () => {
    let run = startRun("daily", dailySeed("2026-12-13"), "2026-12-13");
    for (const column of [0, 1, 2, 3, 4, 0, 1]) run = dropInto(run, column).run;
    const again = restoreRun("daily", run.seed, run.date, encodeMoves(run.moves), run.session);
    expect(again?.state).toEqual(run.state);
    expect(restoreRun("classic", 1, null, "\u0000\u0000zzz", run.session)).toBeNull();
  });
});
