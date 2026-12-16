import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  ARROWS_EACH,
  AUTO_RELEASE_STEPS,
  BEAT_STEPS,
  END_BEAT_STEPS,
  MAX_SHOTS,
  REGULATION_SHOTS,
  SIGHT_MAX,
  SWAY_FRESH,
  SWAY_TIRED,
  TIRED_STEPS,
  WIND_MAX,
} from "./constants";
import {
  calm,
  finishBeat,
  fresh,
  loose,
  makeRng,
  play,
  playRegulation,
  shooterOf,
  shotThrough,
  wait,
} from "./helpers.testkit";
import { core, isLegalBullseye, sightNow } from "./index";
import { landingOf, ringPoints, sightBase, swayAt, swayWidth } from "./scoring";
import { endOf, endsEnd, isSudden, shooterOf as seatOfShot, windIndexOf } from "./turns";

describe("18 bullseye bow: setup and order", () => {
  it("rolls one wind per arrow index plus the sudden death rounds, within the limits", () => {
    const state = fresh(9);
    expect(state.winds).toHaveLength(ARROWS_EACH + 3);
    expect(state.phases).toHaveLength(MAX_SHOTS);
    for (const wind of state.winds) expect(Math.abs(wind)).toBeLessThanOrEqual(WIND_MAX);
    for (let i = 1; i < state.winds.length; i += 1) {
      expect(Math.abs((state.winds[i] ?? 0) - (state.winds[i - 1] ?? 0))).toBeLessThanOrEqual(
        WIND_MAX * 0.25 + 1e-9,
      );
    }
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.outcome(state)).toBeNull();
  });

  it("is deterministic and differs between seeds", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(fresh(4).winds).not.toEqual(fresh(5).winds);
  });

  it("alternates seats within an end and swaps who opens each end", () => {
    const order = (first: "p1" | "p2") =>
      Array.from({ length: REGULATION_SHOTS }, (_, shot) => seatOfShot(shot, first)).join(" ");
    expect(order("p1")).toBe("p1 p2 p1 p2 p2 p1 p2 p1 p1 p2 p1 p2");
    expect(order("p2")).toBe("p2 p1 p2 p1 p1 p2 p1 p2 p2 p1 p2 p1");
    expect(seatOfShot(12, "p1")).toBe("p1");
    expect(seatOfShot(13, "p1")).toBe("p2");
    expect(seatOfShot(14, "p2")).toBe("p2");
  });

  it("gives both seats the same wind for the same arrow of the end, and a new one in sudden death", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(windIndexOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect([12, 13, 14, 15, 16, 17].map(windIndexOf)).toEqual([6, 6, 7, 7, 8, 8]);
    expect([0, 3, 4, 11, 12].map(endOf)).toEqual([1, 1, 2, 3, 0]);
    expect([0, 11, 12].map(isSudden)).toEqual([false, false, true]);
    expect([0, 3, 7, 11, 12].map(endsEnd)).toEqual([false, true, true, true, false]);
  });

  it("starts with the first seat aiming and nobody else allowed", () => {
    const state = fresh(2, "p2");
    expect(core.actor(state)).toBe("p2");
    expect(core.isLegal(state, "p1", { type: "aim", dx: 9, dy: 0 })).toBe(false);
  });
});

describe("18 bullseye bow: scoring", () => {
  it("scores the rings by distance from the centre", () => {
    const cases: [number, number][] = [
      [0, 10],
      [6, 10],
      [6.01, 8],
      [12, 8],
      [12.5, 6],
      [18, 6],
      [24, 4],
      [24.01, 2],
      [30, 2],
      [30.01, 0],
    ];
    for (const [dist, points] of cases) expect(ringPoints(dist), String(dist)).toBe(points);
  });

  it("moves the sight half the finger distance and keeps it within 36 units", () => {
    expect(sightBase(20, -10)).toEqual({ x: 10, y: -5 });
    const far = sightBase(300, 400);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(SIGHT_MAX, 9);
    expect(far.y / far.x).toBeCloseTo(4 / 3, 9);
  });

  it("sways by two slow waves that widen from 5 to 10 units over 4 s of holding", () => {
    expect(swayWidth(0)).toBe(SWAY_FRESH);
    expect(swayWidth(TIRED_STEPS / 2)).toBeCloseTo(7.5, 9);
    expect(swayWidth(TIRED_STEPS)).toBe(SWAY_TIRED);
    expect(swayWidth(TIRED_STEPS * 3)).toBe(SWAY_TIRED);
    expect(swayWidth(-5)).toBe(SWAY_FRESH);
    expect(swayAt({ x: 0, y: 0 }, 0, 0)).toEqual({ x: 0, y: 0 });
    // the x wave peaks a quarter period (102 / 4 steps) in, the y wave at a quarter of 138
    expect(swayAt({ x: 0, y: 0 }, 25.5, 0).x).toBeCloseTo(5, 9);
    expect(swayAt({ x: 0, y: 0 }, 34.5, 0).y).toBeCloseTo(5, 9);
    for (let age = 0; age < 600; age += 7) {
      const sway = swayAt({ x: 1.3, y: 2.9 }, age, 0);
      expect(Math.abs(sway.x)).toBeLessThanOrEqual(5 + 1e-9);
      expect(Math.abs(sway.y)).toBeLessThanOrEqual(5 + 1e-9);
    }
  });

  it("pushes the landing sideways by 0.9 of the wind and never down", () => {
    expect(landingOf({ x: 2, y: -3 }, 5)).toEqual({ x: 6.5, y: -3 });
    expect(landingOf({ x: 2, y: -3 }, -6).x).toBeCloseTo(-3.4, 9);
  });
});

describe("18 bullseye bow: an arrow", () => {
  it("lands at half the drag in a calm round and scores its ring", () => {
    const state = loose(calm(), 20, 0);
    const [arrow] = state.arrows;
    expect(arrow).toMatchObject({
      seat: "p1",
      shot: 0,
      x: 10,
      y: 0,
      dist: 10,
      points: 8,
      sudden: false,
    });
    expect(state.totals).toEqual({ p1: 8, p2: 0 });
    expect(core.score?.(state)).toEqual({ p1: 8, p2: 0 });
    expect(state.phase).toBe("beat");
    expect(core.actor(state)).toBeNull();
  });

  it("is pushed by the wind and shown the same wind to both seats", () => {
    let state = calm();
    state = { ...state, winds: state.winds.map(() => 4) };
    state = loose(state, 6, 0);
    expect(state.arrows[0]?.x).toBeCloseTo(3 + 3.6, 9);
    expect(core.view(state, "p1").wind).toBe(4);
    expect(core.view(state, "p2").wind).toBe(4);
  });

  it("holds the result for 0.8 s, then the other seat aims; the end tally lasts longer", () => {
    let state = loose(calm(), 12);
    expect(state.beatLength).toBe(BEAT_STEPS);
    state = wait(state, BEAT_STEPS - 1);
    expect(state.phase).toBe("beat");
    state = wait(state, 1);
    expect(state.phase).toBe("aim");
    expect(shooterOf(state)).toBe("p2");
    expect(state.press).toBeNull();
    for (let i = 0; i < 2; i += 1) state = shotThrough(state, 12);
    state = loose(state, 12);
    expect(state.beatLength).toBe(END_BEAT_STEPS);
  });

  it("scores a miss outside the face as zero", () => {
    const state = loose(calm(), 200, 0);
    expect(state.arrows[0]?.points).toBe(0);
    expect(state.totals.p1).toBe(0);
  });

  it("cancels a drag shorter than 6 and lets the seat try again", () => {
    let state = play(calm(), "p1", { type: "aim", dx: 4, dy: 0 });
    state = play(state, "p1", { type: "release" });
    expect(state.press).toBeNull();
    expect(state.arrows).toHaveLength(0);
    expect(state.phase).toBe("aim");
    state = loose(state, 14);
    expect(state.arrows).toHaveLength(1);
  });

  it("counts the farthest the finger went, so moving out and back still fires", () => {
    let state = play(calm(), "p1", { type: "aim", dx: 10, dy: 0 });
    state = play(state, "p1", { type: "aim", dx: 2, dy: 0 });
    expect(state.press?.travel).toBe(10);
    state = play(state, "p1", { type: "release" });
    expect(state.arrows[0]).toMatchObject({ x: 1, points: 10 });
  });

  it("drops the press on cancel, keeping the turn", () => {
    let state = play(calm(), "p1", { type: "aim", dx: 30, dy: 0 });
    state = play(state, "p1", { type: "cancel" });
    expect(state.press).toBeNull();
    expect(state.phase).toBe("aim");
    expect(core.view(state, "p1").sight).not.toBeNull();
  });

  it("lets go by itself after 8 s of holding, at the current sight", () => {
    let state = play(calm(), "p1", { type: "aim", dx: 20, dy: 0 });
    state = wait(state, AUTO_RELEASE_STEPS - 1);
    expect(state.arrows).toHaveLength(0);
    state = wait(state, 1);
    expect(state.arrows).toHaveLength(1);
    expect(state.arrows[0]?.seat).toBe("p1");
    expect(state.phase).toBe("beat");
  });

  it("sways the sight and widens the sway as the arm tires", () => {
    const state = { ...calm(), phases: calm().phases.map(() => ({ x: Math.PI / 2, y: 0 })) };
    const fresh0 = sightNow(state);
    expect(fresh0?.x).toBeCloseTo(SWAY_FRESH, 9);
    const held = play(state, "p1", { type: "aim", dx: 0, dy: 0 });
    const tired = wait(held, TIRED_STEPS);
    // after exactly one tired width: age and hold advanced together, x wave back near its crest
    expect(Math.abs(sightNow(tired)?.x ?? 0)).toBeGreaterThan(SWAY_FRESH * 0.9);
    expect(sightNow(wait(state, 1))?.x).not.toBe(fresh0?.x);
    expect(sightNow({ ...state, phase: "beat" })).toBeNull();
  });
});

describe("18 bullseye bow: input checks", () => {
  const state = calm();

  it("rejects the other seat, bad numbers and unknown actions", () => {
    expect(isLegalBullseye(state, "p2", { type: "aim", dx: 1, dy: 1 })).toBe(false);
    expect(isLegalBullseye(state, "p1", { type: "aim", dx: Number.NaN, dy: 0 })).toBe(false);
    expect(isLegalBullseye(state, "p1", { type: "aim", dx: 0, dy: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
    expect(isLegalBullseye(state, "p1", { type: "aim", dx: 3 } as never)).toBe(false);
    expect(isLegalBullseye(state, "p1", { type: "shoot" } as never)).toBe(false);
    expect(isLegalBullseye(state, "p1", null as never)).toBe(false);
    expect(isLegalBullseye(state, "p1", "release" as never)).toBe(false);
  });

  it("rejects release and cancel without a press", () => {
    expect(core.isLegal(state, "p1", { type: "release" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "cancel" })).toBe(false);
    const pressed = play(state, "p1", { type: "aim", dx: 8, dy: 0 });
    expect(core.isLegal(pressed, "p1", { type: "release" })).toBe(true);
    expect(core.isLegal(pressed, "p1", { type: "cancel" })).toBe(true);
  });

  it("rejects everything during the result beat and after the match", () => {
    const beat = loose(state, 12);
    expect(core.isLegal(beat, "p2", { type: "aim", dx: 9, dy: 0 })).toBe(false);
    expect(core.isLegal(beat, "p1", { type: "aim", dx: 9, dy: 0 })).toBe(false);
    const over = { ...state, phase: "over" as const, winner: "p1" as const };
    expect(core.isLegal(over, "p1", { type: "aim", dx: 9, dy: 0 })).toBe(false);
    expect(wait(over, 5)).toBe(over);
    expect(core.actor(over)).toBeNull();
  });

  it("throws a clear error when an illegal action is applied", () => {
    expect(() => play(state, "p2", { type: "aim", dx: 9, dy: 0 })).toThrow(
      /bullseye bow: p2 cannot play/,
    );
  });

  it("does not change the state it is given", () => {
    const before = JSON.stringify(state);
    play(state, "p1", { type: "aim", dx: 20, dy: 4 });
    wait(state, 30);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("18 bullseye bow: winning", () => {
  // drags that land on known rings in a calm round: 12 -> ring 10 (dist 6), 24 -> ring 8 (12)
  const TEN = 12;
  const EIGHT = 24;

  it("gives the match to the higher total after 12 arrows", () => {
    // p1 shoots shots 0, 2, 4, ... for seat order p1 p2 p1 p2 / p2 p1 p2 p1 / p1 p2 p1 p2
    const drags = [TEN, EIGHT, TEN, EIGHT, EIGHT, TEN, EIGHT, TEN, TEN, EIGHT, TEN, EIGHT];
    const state = playRegulation(calm(), drags);
    expect(state.totals).toEqual({ p1: 60, p2: 48 });
    expect(state.arrows).toHaveLength(12);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(state.phase).toBe("over");
    const seatTwo = playRegulation(
      calm(),
      drags.map((d) => (d === TEN ? EIGHT : TEN)),
    );
    expect(core.outcome(seatTwo)).toEqual({ winner: "p2" });
  });

  it("goes to sudden death on equal totals and the closer arrow wins", () => {
    let state = playRegulation(
      calm(),
      Array.from({ length: 12 }, () => TEN),
    );
    expect(core.outcome(state)).toBeNull();
    expect(state.shot).toBe(12);
    expect(core.view(state, "p1").sudden).toBe(true);
    expect(core.view(state, "p1").end).toBe(0);
    // first seat 8 away, second 6 away: the second seat is closer
    state = shotThrough(state, 16);
    expect(core.outcome(state)).toBeNull();
    state = loose(state, 12);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    // sudden death arrows do not touch the totals
    expect(state.totals).toEqual({ p1: 60, p2: 60 });
    expect(state.arrows.slice(-2).every((a) => a.sudden)).toBe(true);
  });

  it("repeats equal sudden death rounds up to 3 times with a new wind, then calls a draw", () => {
    let state = playRegulation(
      calm(),
      Array.from({ length: 12 }, () => TEN),
    );
    for (let round = 0; round < 3; round += 1) {
      expect(core.outcome(state)).toBeNull();
      expect(core.view(state, "p1").wind).toBe(0);
      state = shotThrough(state, 10);
      state = shotThrough(state, -10);
    }
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(state.arrows).toHaveLength(MAX_SHOTS);
    expect(state.phase).toBe("over");
  });

  it("settles sudden death in a later round", () => {
    let state = playRegulation(
      calm(),
      Array.from({ length: 12 }, () => TEN),
    );
    state = shotThrough(shotThrough(state, 10), -10);
    state = shotThrough(state, 8);
    state = loose(state, 20);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.shot).toBe(15);
  });
});

describe("18 bullseye bow: what each seat sees", () => {
  it("shows the shooter its sight and the waiting seat only a faint rival sight", () => {
    let state = play(calm(), "p1", { type: "aim", dx: 20, dy: 0 });
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.yourTurn).toBe(true);
    expect(theirs.yourTurn).toBe(false);
    expect(mine.sight).toEqual({ x: 10, y: 0 });
    expect(mine.rivalSight).toBeNull();
    expect(theirs.sight).toBeNull();
    expect(theirs.rivalSight).toEqual({ x: 10, y: 0 });
    expect(mine.press?.dx).toBe(20);
    expect(theirs.press).toBeNull();
    expect(mine.shooter).toBe("p1");
    expect(theirs.shooter).toBe("p1");
    state = loose(calm(), 20);
    expect(core.view(state, "p1").sight).toBeNull();
    expect(core.view(state, "p2").rivalSight).toBeNull();
    expect(core.view(state, "p2").arrows).toEqual(state.arrows);
  });

  it("counts the arrows each seat still has and the end it is in", () => {
    let state = calm();
    expect(core.view(state, "p1").arrowsLeft).toEqual({ p1: 6, p2: 6 });
    expect(core.view(state, "p1").end).toBe(1);
    state = loose(state, 12);
    expect(core.view(state, "p1").arrowsLeft).toEqual({ p1: 5, p2: 6 });
    state = finishBeat(state);
    expect(core.view(state, "p2").arrowsLeft).toEqual({ p1: 5, p2: 6 });
    state = playRegulation(state, [12, 12, 12]);
    expect(core.view(state, "p1").end).toBe(2);
    expect(core.view(state, "p1").arrowsLeft).toEqual({ p1: 4, p2: 4 });
  });
});

describe("18 bullseye bow: through the match runner", () => {
  it("plays one scoring round and ends the match with its winner", () => {
    const runner = createMatchRunner({ core, seed: 11, mode: "friend", makeRng });
    runner.begin();
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 200_000) {
      steps += 1;
      const { match, game } = runner.state();
      if (match.phase === "playing" && game && game.phase === "aim") {
        const seat = shooterOf(game);
        if (game.press === null) runner.submit(seat, { type: "aim", dx: 14, dy: -6 });
        else if (game.phaseTick > 100) runner.submit(seat, { type: "release" });
      }
      runner.tick();
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.round).toBe(1);
    expect(match.winner).not.toBeNull();
  });
});
