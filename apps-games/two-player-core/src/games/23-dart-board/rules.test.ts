import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { pointOnSector } from "./board";
import {
  AUTO_RELEASE_STEPS,
  BEAT_STEPS,
  DARTS_PER_TURN,
  MAX_ROUNDS,
  MAX_THROWS,
  MIN_DRAG,
  SECTOR_ORDER,
  START_SCORE,
  TALLY_STEPS,
} from "./constants";
import {
  calm,
  dart,
  finishBeat,
  fresh,
  makeRng,
  play,
  throwAt,
  thrower,
  wait,
} from "./helpers.testkit";
import { core, isLegalDart, meta as metadata, sightNow } from "./index";
import {
  decideRound,
  decideSudden,
  needsSudden,
  seatAfter,
  suddenStart,
  turnPoints,
} from "./turns";
import type { DartState } from "./types";

/** A spot in the middle of a ring of the sector that carries `number`. */
const spot = (number: number, radius: number) =>
  pointOnSector(SECTOR_ORDER.indexOf(number as (typeof SECTOR_ORDER)[number]), radius);
const single = (n: number) => spot(n, 12);
const treble = (n: number) => spot(n, 23.5);
const double = (n: number) => spot(n, 38);
const MISS = { x: 45, y: 0 };
const BULL = { x: 0, y: 0 };

/** Both seats play one whole round of three misses each. */
const missRound = (state: DartState): DartState => {
  let next = state;
  for (let i = 0; i < 2 * DARTS_PER_TURN; i += 1) next = dart(next, MISS);
  return next;
};

describe("23 dart board: setup", () => {
  it("starts both seats on 301 with nobody to move during the result beat", () => {
    const state = fresh(3);
    expect(state.remaining).toEqual({ p1: START_SCORE, p2: START_SCORE });
    expect(state.phases).toHaveLength(MAX_THROWS);
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.outcome(state)).toBeNull();
    expect(core.actor(state)).toBe("p1");
    expect(core.score?.(state)).toEqual({ p1: 301, p2: 301 });
    expect(core.actor(throwAt(calm(1), MISS))).toBeNull();
  });

  it("lets the seat that opens the round be chosen, and tunes the start score", () => {
    expect(core.actor(fresh(1, "p2"))).toBe("p2");
    const tuned = fresh(1, "p1", { startScore: 101 });
    expect(tuned.remaining).toEqual({ p1: 101, p2: 101 });
    for (const bad of [0, -5, 1.5, "301", Number.NaN]) {
      expect(fresh(1, "p1", { startScore: bad }).startScore).toBe(START_SCORE);
    }
  });

  it("is deterministic and differs between seeds", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(fresh(4).phases).not.toEqual(fresh(5).phases);
  });

  it("exposes catalog metadata", () => {
    expect(metadata).toMatchObject({
      id: 23,
      slug: "dart-board",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("23-dart-board");
    expect(core.kind).toBe("realtime");
  });
});

describe("23 dart board: aiming and legality", () => {
  it("lets only the seat to throw aim, and release only after a press", () => {
    const state = fresh(1);
    expect(isLegalDart(state, "p1", { type: "aim", dx: 5, dy: 5 })).toBe(true);
    expect(isLegalDart(state, "p2", { type: "aim", dx: 5, dy: 5 })).toBe(false);
    expect(isLegalDart(state, "p1", { type: "release" })).toBe(false);
    expect(isLegalDart(state, "p1", { type: "cancel" })).toBe(false);
    const pressed = play(state, "p1", { type: "aim", dx: 30, dy: 0 });
    expect(isLegalDart(pressed, "p1", { type: "release" })).toBe(true);
    expect(isLegalDart(pressed, "p1", { type: "cancel" })).toBe(true);
    expect(isLegalDart(pressed, "p2", { type: "release" })).toBe(false);
  });

  it("refuses malformed input and throws when an illegal action is applied", () => {
    const state = fresh(1);
    for (const bad of [
      { type: "aim", dx: Number.NaN, dy: 0 },
      { type: "aim", dx: 0, dy: Number.POSITIVE_INFINITY },
      { type: "aim", dx: "3", dy: 0 },
      { type: "throw" },
      null,
      "release",
    ]) {
      expect(isLegalDart(state, "p1", bad as never)).toBe(false);
    }
    expect(() => play(state, "p2", { type: "aim", dx: 1, dy: 1 })).toThrow(
      /dart board: p2 cannot play/,
    );
    expect(() => play(state, "p1", { type: "release" })).toThrow();
    const beat = throwAt(calm(1), MISS);
    expect(isLegalDart(beat, "p1", { type: "aim", dx: 1, dy: 1 })).toBe(false);
    expect(isLegalDart(beat, "p2", { type: "aim", dx: 1, dy: 1 })).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = calm(1);
    const copy = JSON.stringify(state);
    play(state, "p1", { type: "aim", dx: 10, dy: 10 });
    wait(state, 5);
    throwAt(state, MISS);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("cancels a drag shorter than the minimum and lets the player try again", () => {
    let state = calm(1);
    state = play(state, "p1", { type: "aim", dx: MIN_DRAG - 1, dy: 0 });
    state = play(state, "p1", { type: "release" });
    expect(state.press).toBeNull();
    expect(state.throws).toHaveLength(0);
    expect(state.phase).toBe("aim");
    // a longer drag that comes back to the middle still counts as a throw
    state = play(state, "p1", { type: "aim", dx: 40, dy: 0 });
    state = play(state, "p1", { type: "aim", dx: 0, dy: 0 });
    state = play(state, "p1", { type: "release" });
    expect(state.throws).toHaveLength(1);
    expect(state.throws[0]?.ring).toBe("bull");
  });

  it("drops the press on cancel and keeps the held time of one press while the finger moves", () => {
    let state = calm(1);
    state = play(state, "p1", { type: "aim", dx: 30, dy: 0 });
    state = wait(state, 10);
    state = play(state, "p1", { type: "aim", dx: 31, dy: 2 });
    expect(state.press?.held).toBe(10);
    expect(state.press?.travel).toBeGreaterThan(30);
    state = play(state, "p1", { type: "cancel" });
    expect(state.press).toBeNull();
  });

  it("puts the sight at the centre before any press and adds the sway to the finger's sight", () => {
    expect(sightNow(calm(1))).toEqual({ x: 0, y: 0 });
    const moved = play(calm(1), "p1", { type: "aim", dx: 20, dy: -10 });
    expect(sightNow(moved)).toEqual({ x: 12, y: -6 });
    const swaying = wait(play(fresh(7), "p1", { type: "aim", dx: 20, dy: -10 }), 30);
    const sight = sightNow(swaying);
    expect(sight).not.toEqual({ x: 12, y: -6 });
    expect(Math.hypot((sight?.x ?? 0) - 12, (sight?.y ?? 0) + 6)).toBeLessThan(3);
    expect(sightNow(throwAt(calm(1), MISS))).toBeNull();
  });

  it("throws by itself after 8 seconds of holding", () => {
    let state = play(calm(1), "p1", { type: "aim", dx: 50, dy: 0 });
    state = wait(state, AUTO_RELEASE_STEPS - 1);
    expect(state.throws).toHaveLength(0);
    state = wait(state, 1);
    expect(state.throws).toHaveLength(1);
    expect(state.phase).toBe("beat");
  });

  it("does not throw by itself with no finger down", () => {
    const state = wait(fresh(1), AUTO_RELEASE_STEPS + 100);
    expect(state.throws).toHaveLength(0);
    expect(state.phase).toBe("aim");
  });
});

describe("23 dart board: scoring a turn", () => {
  it("takes each dart off the remaining score at once and passes the board after three", () => {
    let state = calm(1);
    state = throwAt(state, treble(20));
    expect(state.remaining.p1).toBe(241);
    expect(state.throws[0]).toMatchObject({
      seat: "p1",
      no: 1,
      value: 60,
      ring: "treble",
      bust: false,
    });
    state = finishBeat(state);
    expect(thrower(state)).toBe("p1");
    state = dart(state, single(5));
    state = dart(state, double(10));
    expect(state.remaining.p1).toBe(301 - 60 - 5 - 20);
    expect(thrower(state)).toBe("p2");
    expect(state.round).toBe(1);
    expect(state.turnStart).toBe(301);
    expect(state.turnDarts).toHaveLength(0);
    expect(state.throws.map((t) => t.no)).toEqual([1, 2, 3]);
  });

  it("runs the beat for 0.8 s after a dart and longer after the last dart of a turn", () => {
    let state = throwAt(calm(1), single(20));
    expect(state.beatLength).toBe(BEAT_STEPS);
    expect(wait(state, BEAT_STEPS - 1).phase).toBe("beat");
    expect(wait(state, BEAT_STEPS).phase).toBe("aim");
    state = finishBeat(state);
    expect(state.phase).toBe("aim");
    const last = throwAt(dart(dart(calm(1), MISS), MISS), MISS);
    expect(last.beatLength).toBe(TALLY_STEPS);
    expect(wait(last, TALLY_STEPS - 1).phase).toBe("beat");
    expect(thrower(finishBeat(last))).toBe("p2");
  });

  it("alternates turns within a round, opening with the first seat, and counts rounds", () => {
    let state = calm(1, "p2");
    expect(thrower(state)).toBe("p2");
    state = missRound(state);
    expect(state.round).toBe(2);
    expect(thrower(state)).toBe("p2");
    expect(state.throws.filter((t) => t.round === 1).map((t) => t.seat)).toEqual([
      "p2",
      "p2",
      "p2",
      "p1",
      "p1",
      "p1",
    ]);
    expect(seatAfter("p2", "p2")).toBe("p1");
    expect(seatAfter("p1", "p2")).toBeNull();
  });

  it("busts when a dart would go below zero: the turn's darts are cancelled and the score returns", () => {
    let state = calm(1, "p1", { startScore: 100 });
    state = dart(state, treble(20));
    expect(state.remaining.p1).toBe(40);
    state = throwAt(state, treble(20));
    expect(state.throws[1]).toMatchObject({ bust: true, finish: false, value: 60 });
    expect(state.remaining.p1).toBe(100);
    expect(state.beatLength).toBe(TALLY_STEPS);
    state = finishBeat(state);
    // the rest of the turn is lost: the other seat throws at once
    expect(thrower(state)).toBe("p2");
    expect(state.remaining).toEqual({ p1: 100, p2: 100 });
    expect(turnPoints(state.throws.slice(0, 2))).toBe(60);
  });

  it("busts on the very first dart and on a dart that leaves exactly one", () => {
    const state = throwAt(calm(1, "p1", { startScore: 10 }), treble(20));
    expect(state.throws[0]?.bust).toBe(true);
    expect(state.remaining.p1).toBe(10);
    const leaves = throwAt(calm(1, "p1", { startScore: 10 }), single(9));
    expect(leaves.throws[0]?.bust).toBe(false);
    expect(leaves.remaining.p1).toBe(1);
  });

  it("finishes on exactly zero with any scoring segment, no double needed", () => {
    for (const [target, start] of [
      [single(7), 7],
      [treble(7), 21],
      [double(7), 14],
      [BULL, 50],
    ] as const) {
      const state = throwAt(calm(1, "p1", { startScore: start }), target);
      expect(state.throws[0]).toMatchObject({ finish: true, bust: false });
      expect(state.remaining.p1).toBe(0);
      expect(state.finished.p1).toBe(state.throws[0]?.value);
    }
  });

  it("ends a finishing turn at once: the unthrown darts are skipped", () => {
    const state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    expect(thrower(state)).toBe("p2");
    expect(state.dartNo).toBe(0);
  });
});

describe("23 dart board: deciding the match", () => {
  it("lets the other seat answer in the same round, then the lone finisher wins", () => {
    let state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    expect(core.outcome(state)).toBeNull();
    for (let i = 0; i < 2; i += 1) state = dart(state, MISS);
    expect(core.outcome(state)).toBeNull();
    state = finishBeat(throwAt(state, MISS));
    expect(state.phase).toBe("over");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(wait(state, 10)).toBe(state);
  });

  it("gives the win to the second seat when only it finishes", () => {
    let state = missRound(calm(1, "p1", { startScore: 20 }));
    expect(state.round).toBe(2);
    for (let i = 0; i < 3; i += 1) state = dart(state, MISS);
    state = finishBeat(throwAt(state, single(20)));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("compares the finishing dart values of both seats", () => {
    const base = calm(1, "p1", { startScore: 40 });
    let state = finishBeat(throwAt(base, double(20)));
    state = finishBeat(throwAt(state, treble(10)));
    // p2 needed 40 too: treble 10 is 30 and leaves 10; finish with a single 10
    state = finishBeat(throwAt(state, single(10)));
    expect(state.finished).toEqual({ p1: 40, p2: 10 });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    const other = finishBeat(throwAt(calm(1, "p2", { startScore: 40 }), double(20)));
    const second = finishBeat(throwAt(finishBeat(throwAt(other, treble(10))), single(10)));
    expect(core.outcome(second)).toEqual({ winner: "p2" });
  });

  it("settles equal finishing darts with one sudden death dart each, closest to the bull", () => {
    let state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    state = finishBeat(throwAt(state, single(20)));
    expect(core.outcome(state)).toBeNull();
    expect(state.sudden).toEqual({ attempt: 1, dist: { p1: null, p2: null } });
    expect(thrower(state)).toBe("p1");
    state = finishBeat(throwAt(state, { x: 3, y: 0 }));
    expect(thrower(state)).toBe("p2");
    state = throwAt(state, { x: 2, y: 0 });
    // sudden darts never change the scores
    expect(state.remaining).toEqual({ p1: 0, p2: 0 });
    expect(state.throws[state.throws.length - 1]?.sudden).toBe(true);
    state = finishBeat(state);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("throws again on equal sudden death distances and calls a draw after three attempts", () => {
    let state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    state = finishBeat(throwAt(state, single(20)));
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      expect(state.sudden?.attempt).toBe(attempt);
      expect(core.outcome(state)).toBeNull();
      state = finishBeat(throwAt(finishBeat(throwAt(state, { x: 3, y: 0 })), { x: 0, y: 3 }));
    }
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("plays on past the first sudden death when the first attempt is level and the second is not", () => {
    let state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    state = finishBeat(throwAt(state, single(20)));
    state = finishBeat(throwAt(finishBeat(throwAt(state, { x: 3, y: 0 })), { x: 0, y: 3 }));
    expect(state.sudden?.attempt).toBe(2);
    state = finishBeat(throwAt(finishBeat(throwAt(state, { x: 1, y: 0 })), { x: 0, y: 2 }));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("after 12 rounds with no finish the lower remaining score wins", () => {
    let state = calm(1);
    state = finishBeat(throwAt(state, single(1)));
    for (let i = 0; i < 2; i += 1) state = dart(state, MISS);
    for (let i = 0; i < 3; i += 1) state = dart(state, MISS);
    for (let round = 2; round < MAX_ROUNDS; round += 1) state = missRound(state);
    expect(state.round).toBe(MAX_ROUNDS);
    expect(core.outcome(state)).toBeNull();
    state = missRound(state);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.score?.(state)).toEqual({ p1: 300, p2: 301 });
  });

  it("calls the match a draw when the scores are equal after 12 rounds", () => {
    let state = calm(1);
    for (let round = 1; round <= MAX_ROUNDS; round += 1) state = missRound(state);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("gives the second seat the win when it is lower after 12 rounds", () => {
    let state = calm(1, "p1");
    for (let i = 0; i < 3; i += 1) state = dart(state, MISS);
    state = finishBeat(throwAt(state, single(3)));
    for (let i = 0; i < 2; i += 1) state = dart(state, MISS);
    for (let round = 2; round <= MAX_ROUNDS; round += 1) state = missRound(state);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("decides rounds with the turn helpers", () => {
    const none = { p1: null, p2: null };
    expect(decideRound(none, { p1: 5, p2: 9 }, 3)).toBeNull();
    expect(decideRound({ p1: 10, p2: 20 }, { p1: 0, p2: 0 }, 3)).toBe("p2");
    expect(decideRound({ p1: 20, p2: 10 }, { p1: 0, p2: 0 }, 3)).toBe("p1");
    expect(decideRound({ p1: 20, p2: 20 }, { p1: 0, p2: 0 }, 3)).toBeNull();
    expect(needsSudden({ p1: 20, p2: 20 })).toBe(true);
    expect(needsSudden({ p1: 20, p2: null })).toBe(false);
    expect(needsSudden(none)).toBe(false);
    expect(decideSudden({ attempt: 1, dist: { p1: 2, p2: 1 } })).toEqual({
      winner: "p2",
      next: null,
    });
    expect(decideSudden({ attempt: 1, dist: { p1: 1, p2: 1 } })).toEqual({
      winner: null,
      next: suddenStart(2),
    });
    expect(decideSudden({ attempt: 3, dist: { p1: 1, p2: 1 } }).winner).toBe("draw");
  });
});

describe("23 dart board: the view", () => {
  it("shows both scores, this turn's darts and only your own sight", () => {
    let state = throwAt(calm(1), treble(20));
    state = finishBeat(state);
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine).toMatchObject({
      you: "p1",
      yourTurn: true,
      thrower: "p1",
      dartNo: 1,
      turnScore: 60,
    });
    expect(mine.remaining).toEqual({ p1: 241, p2: 301 });
    expect(mine.turnDarts).toHaveLength(1);
    expect(mine.lastThrow?.value).toBe(60);
    expect(mine.sight).not.toBeNull();
    expect(mine.rivalSight).toBeNull();
    expect(theirs.yourTurn).toBe(false);
    expect(theirs.sight).toBeNull();
    expect(theirs.rivalSight).toEqual(mine.sight);
    expect(theirs.press).toBeNull();
    const pressed = play(state, "p1", { type: "aim", dx: 20, dy: 0 });
    expect(core.view(pressed, "p1").press?.dx).toBe(20);
    expect(core.view(pressed, "p2").press).toBeNull();
  });

  it("shows no sight and a turn age of zero during the beat, and the winner at the end", () => {
    const beat = core.view(throwAt(calm(1), MISS), "p1");
    expect(beat).toMatchObject({ yourTurn: false, sight: null, rivalSight: null, turnAge: 0 });
    expect(beat.lastThrow?.ring).toBe("miss");
    expect(core.view(fresh(1), "p1").lastThrow).toBeNull();
    const over = finishBeat(
      throwAt(finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20))), MISS),
    );
    const view = core.view(wait(over, 1), "p1");
    expect(view.winner).toBeNull();
  });

  it("marks sudden death in the view", () => {
    let state = finishBeat(throwAt(calm(1, "p1", { startScore: 20 }), single(20)));
    state = finishBeat(throwAt(state, single(20)));
    const view = core.view(state, "p1");
    expect(view).toMatchObject({ sudden: true, dartNo: 0, yourTurn: true });
    expect(view.finished).toEqual({ p1: 20, p2: 20 });
  });
});

describe("23 dart board: through the runner", () => {
  it("plays a friend match to a result and replays from the same seed", () => {
    const run = () => {
      const runner = createMatchRunner({
        core,
        seed: 11,
        mode: "friend",
        level: 2,
        makeRng,
        gameOptions: { startScore: 30 },
      });
      runner.begin();
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 200_000) {
        guard += 1;
        const { game, match } = runner.state();
        if (match.phase === "playing" && game?.phase === "aim") {
          const seat = thrower(game);
          if (game.press === null) runner.submit(seat, { type: "aim", dx: 8, dy: -9 });
          else if (game.phaseTick > 30) runner.submit(seat, { type: "release" });
        }
        runner.tick();
      }
      return runner;
    };
    const a = run();
    expect(a.state().match.phase).toBe("match-end");
    expect(a.state().match.winner).not.toBeNull();
    expect(a.submit("p1", { type: "aim", dx: 1, dy: 1 })).toBe(false);
    expect(run().state().game).toEqual(a.state().game);
  });
});
