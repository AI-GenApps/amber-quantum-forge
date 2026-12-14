import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import {
  AIM_TICKS,
  ANGLE_MAX,
  ANGLE_MIN,
  BEAT_TICKS,
  DAMAGE_HIT,
  DAMAGE_SPLASH,
  GROUND_Y,
  HEALTH,
  MAX_PULL,
  MAX_THROWS,
  MOUND_CENTER_MAX,
  MOUND_CENTER_MIN,
  MOUND_HEIGHT_MAX,
  MOUND_HEIGHT_MIN,
  PAD_JITTER,
  SPLASH_RADIUS,
} from "./constants";
import { findAim, makeRng, run, runPast, startState, throwAim } from "./fixtures";
import {
  advance,
  aimToPull,
  launchShell,
  previewDots,
  pullToAim,
  rivalCenter,
  simulateThrow,
  splashDamage,
} from "./flight";
import { snowFightCore as core, meta } from "./index";
import { apply } from "./rules";
import { frameFor, moundHeight, rivalBase, surfaceY, xForSeat } from "./terrain";
import type { SnowState } from "./types";

const frameOf = (state: SnowState, seat: Seat) => frameFor(state, seat);
const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("snow fight: setup", () => {
  it("exports the core and metadata", () => {
    expect(core.id).toBe("3-snow-fight");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(meta).toEqual({
      id: 3,
      slug: "snow-fight",
      name: "Snow Fight",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("starts a round with full health, the first seat to throw and a rolled mound", () => {
    const state = startState(4, "p2");
    expect(state.turn).toBe("p2");
    expect(core.actor(state)).toBe("p2");
    expect(state.health).toEqual({ p1: HEALTH, p2: HEALTH });
    expect(core.score?.(state)).toEqual({ p1: HEALTH, p2: HEALTH });
    expect(core.outcome(state)).toBeNull();
    for (let seed = 1; seed <= 30; seed += 1) {
      const s = startState(seed);
      expect(s.mound.center).toBeGreaterThanOrEqual(MOUND_CENTER_MIN);
      expect(s.mound.center).toBeLessThanOrEqual(MOUND_CENTER_MAX);
      expect(s.mound.height).toBeGreaterThanOrEqual(MOUND_HEIGHT_MIN);
      expect(s.mound.height).toBeLessThanOrEqual(MOUND_HEIGHT_MAX);
      for (const seat of ["p1", "p2"] as const) {
        expect(Math.abs(s.pads[seat] - GROUND_Y)).toBeLessThanOrEqual(PAD_JITTER);
      }
    }
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    expect(startState(9)).toEqual(startState(9));
    expect(startState(9).mound).not.toEqual(startState(10).mound);
    const found = findAim(frameOf(startState(9), "p1"), (s) => s.end === "hit");
    expect(throwAim(startState(9), "p1", found.aim)).toEqual(
      throwAim(startState(9), "p1", found.aim),
    );
  });

  it("mirrors the arena for seat 2: own thrower left, mound turned around", () => {
    const state = startState(5);
    const p1 = frameOf(state, "p1");
    const p2 = frameOf(state, "p2");
    expect(p2.mound.center).toBeCloseTo(100 - p1.mound.center);
    expect(p2.ownY).toBe(state.pads.p2);
    expect(p2.rivalY).toBe(state.pads.p1);
    expect(xForSeat(30, "p2")).toBe(70);
    expect(moundHeight(p1.mound, p1.mound.center)).toBeCloseTo(p1.mound.height);
    expect(moundHeight(p1.mound, p1.mound.center + 40)).toBe(0);
    expect(surfaceY(p1, p1.mound.center)).toBeLessThan(surfaceY(p1, 10));
  });
});

describe("snow fight: the pull", () => {
  it("turns a pull back into the opposite throw and its length into power", () => {
    const aim = pullToAim({ dx: -20, dy: 20 });
    expect(aim?.angle).toBeCloseTo(Math.PI / 4);
    expect(aim?.power).toBeCloseTo(Math.hypot(20, 20) / MAX_PULL);
    expect(pullToAim({ dx: -80, dy: 30 })?.power).toBe(1);
  });

  it("cancels a pull under 8 and keeps the angle between 10 and 80 degrees", () => {
    expect(pullToAim({ dx: -5, dy: 5 })).toBeNull();
    expect(pullToAim({ dx: 0, dy: 0 })).toBeNull();
    expect(pullToAim({ dx: -30, dy: 0 })?.angle).toBeCloseTo(ANGLE_MIN);
    expect(pullToAim({ dx: -30, dy: -20 })?.angle).toBeCloseTo(ANGLE_MIN);
    expect(pullToAim({ dx: 0, dy: 30 })?.angle).toBeCloseTo(ANGLE_MAX);
    expect(pullToAim({ dx: 30, dy: 10 })?.angle).toBeCloseTo(ANGLE_MAX);
  });

  it("round-trips a pull through aimToPull", () => {
    const aim = { angle: 0.9, power: 0.7 };
    const back = pullToAim(aimToPull(aim));
    expect(back?.angle).toBeCloseTo(aim.angle);
    expect(back?.power).toBeCloseTo(aim.power);
  });
});

describe("snow fight: illegal inputs", () => {
  const state = startState(2);
  const aim = { type: "aim", dx: -10, dy: 10 } as const;

  it("lets only the seat to move act, and only while aiming", () => {
    expect(core.isLegal(state, "p1", aim)).toBe(true);
    expect(core.isLegal(state, "p2", aim)).toBe(false);
    expect(core.isLegal(state, "p2", { type: "release" })).toBe(false);
    const found = findAim(frameOf(state, "p1"), (s) => s.end === "ground");
    const pull = aimToPull(found.aim);
    let flying = apply(state, "p1", { type: "aim", dx: pull.dx, dy: pull.dy });
    flying = apply(flying, "p1", { type: "release" });
    expect(flying.stage).toBe("flight");
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(flying, seat, aim)).toBe(false);
      expect(core.isLegal(flying, seat, { type: "release" })).toBe(false);
      expect(core.legalActions?.(flying, seat)).toEqual([]);
    }
    const beat = runPast(flying, "flight");
    expect(beat.stage).toBe("beat");
    expect(core.isLegal(beat, "p1", aim)).toBe(false);
    expect(core.isLegal(beat, "p2", aim)).toBe(false);
  });

  it("refuses malformed pulls and unknown actions", () => {
    expect(core.isLegal(state, "p1", { type: "aim", dx: Number.NaN, dy: 1 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "aim", dx: 1, dy: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "aim", dx: "1", dy: 1 } as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "throw" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", 3 as never)).toBe(false);
  });

  it("throws on an illegal apply and never changes the state it is given", () => {
    const before = JSON.stringify(state);
    expect(() => apply(state, "p2", aim)).toThrow(/not legal/);
    apply(state, "p1", aim);
    run(state, 100);
    expect(JSON.stringify(state)).toBe(before);
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "release" }, { type: "cancel" }]);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });

  it("writes the pull, drops it on cancel and cancels a short pull on release", () => {
    let next = apply(state, "p1", aim);
    expect(next.pull).toEqual({ dx: -10, dy: 10 });
    next = apply(next, "p1", { type: "cancel" });
    expect(next.pull).toBeNull();
    next = apply(next, "p1", { type: "aim", dx: -2, dy: 2 });
    next = apply(next, "p1", { type: "release" });
    expect(next.stage).toBe("aim");
    expect(next.pull).toBeNull();
    expect(apply(state, "p1", { type: "release" }).stage).toBe("aim");
    expect(core.actor(next)).toBe("p1");
  });
});

describe("snow fight: flights", () => {
  it("flies the live ball exactly as the simulation does", () => {
    const state = startState(6);
    const frame = frameOf(state, "p1");
    const found = findAim(frame, (s) => s.end === "ground" && s.steps > 60);
    const done = throwAim(state, "p1", found.aim);
    expect(done.last?.landing.x).toBeCloseTo(found.summary.landing.x, 9);
    expect(done.last?.end).toBe("ground");
    const result = advance(frame, launchShell(frame, found.aim));
    expect(result.end).toBeNull();
    expect(near(rivalCenter(frame), { x: rivalBase(frame).x, y: rivalBase(frame).y - 5 })).toBe(0);
  });

  it("takes 34 health for a direct hit and passes the turn after the beat", () => {
    const state = startState(6);
    const found = findAim(frameOf(state, "p1"), (s) => s.end === "hit");
    const done = throwAim(state, "p1", found.aim);
    expect(done.health).toEqual({ p1: HEALTH, p2: HEALTH - DAMAGE_HIT });
    expect(done.last).toMatchObject({ end: "hit", damage: DAMAGE_HIT, selfDamage: 0, seat: "p1" });
    expect(done.throws).toEqual({ p1: 1, p2: 0 });
    expect(done.stage).toBe("beat");
    expect(core.outcome(done)).toBeNull();
    const waiting = run(done, BEAT_TICKS - 1);
    expect(waiting.stage).toBe("beat");
    const next = run(waiting, 1);
    expect(next).toMatchObject({ stage: "aim", turn: "p2", pull: null, ball: null });
    expect(core.actor(next)).toBe("p2");
  });

  it("takes 12 for a splash near the rival and leaves a mark", () => {
    const state = startState(8);
    const frame = frameOf(state, "p1");
    const found = findAim(frame, (s) => s.end === "ground" && splashDamage(frame, s.landing).rival);
    const done = throwAim(state, "p1", found.aim);
    expect(done.health.p2).toBe(HEALTH - DAMAGE_SPLASH);
    expect(done.last?.damage).toBe(DAMAGE_SPLASH);
    expect(done.marks).toHaveLength(1);
    expect(done.marks[0]).toMatchObject({ seat: "p1" });
    expect(near(done.last?.landing ?? { x: 0, y: 0 }, rivalBase(frame))).toBeLessThanOrEqual(
      SPLASH_RADIUS,
    );
  });

  it("a miss on the ground or the mound costs nothing, and leaves a mark for the round", () => {
    const state = startState(8);
    const frame = frameOf(state, "p1");
    const onMound = findAim(
      frame,
      (s) => s.end === "ground" && Math.abs(s.landing.x - frame.mound.center) < 4,
    );
    const done = throwAim(state, "p1", onMound.aim);
    expect(done.health).toEqual({ p1: HEALTH, p2: HEALTH });
    expect(done.last?.damage).toBe(0);
    expect(done.marks).toHaveLength(1);
    expect(done.marks[0]?.x).toBeCloseTo(onMound.summary.landing.x);
    const again = throwAim(
      run(done, BEAT_TICKS),
      "p2",
      findAim(frameOf(done, "p2"), (s) => s.end === "ground").aim,
    );
    expect(again.marks).toHaveLength(2);
  });

  it("a ball that leaves the arena is a miss without a mark", () => {
    const state = startState(3);
    const found = findAim(frameOf(state, "p1"), (s) => s.end === "out");
    const done = throwAim(state, "p1", found.aim);
    expect(done.last?.end).toBe("out");
    expect(done.marks).toHaveLength(0);
    expect(done.health).toEqual({ p1: HEALTH, p2: HEALTH });
  });

  it("splashes the thrower for a ball that falls at their own feet, but never knocks them out", () => {
    const state = startState(3);
    const frame = frameOf(state, "p1");
    const own = findAim(frame, (s) => s.end === "ground" && splashDamage(frame, s.landing).own);
    const done = throwAim(state, "p1", own.aim);
    expect(done.health.p1).toBe(HEALTH - DAMAGE_SPLASH);
    expect(done.last?.selfDamage).toBe(DAMAGE_SPLASH);
    const weak = throwAim({ ...state, health: { p1: 5, p2: HEALTH } }, "p1", own.aim);
    expect(weak.health.p1).toBe(1);
    expect(weak.last?.selfDamage).toBe(4);
    expect(weak.stage).toBe("beat");
  });

  it("works the same for seat 2 in its own frame", () => {
    const state = startState(7, "p2");
    const found = findAim(frameOf(state, "p2"), (s) => s.end === "hit");
    const done = throwAim(state, "p2", found.aim);
    expect(done.health).toEqual({ p1: HEALTH - DAMAGE_HIT, p2: HEALTH });
    const ground = throwAim(
      state,
      "p2",
      findAim(frameOf(state, "p2"), (s) => s.end === "ground").aim,
    );
    const mark = ground.marks[0];
    expect(mark).toBeDefined();
    expect(core.view(ground, "p2").marks[0]?.x).toBeCloseTo(ground.last?.landing.x ?? -1);
    expect(core.view(ground, "p1").marks[0]?.x).toBeCloseTo(100 - (ground.last?.landing.x ?? 0));
  });
});

describe("snow fight: winning and drawing", () => {
  const hitFor = (state: SnowState, seat: Seat) =>
    findAim(frameOf(state, seat), (s) => s.end === "hit").aim;

  it("wins the round by taking the rival's last health with a throw", () => {
    const state = { ...startState(6), health: { p1: HEALTH, p2: 30 } };
    const done = throwAim(state, "p1", hitFor(state, "p1"));
    expect(done.health.p2).toBe(0);
    expect(done.stage).toBe("over");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(core.isLegal(done, "p1", { type: "cancel" })).toBe(false);
    expect(run(done, 10)).toEqual(done);
    expect(core.view(done, "p1").yourTurn).toBe(false);
  });

  it("is won through three direct hits over alternating turns", () => {
    let state = startState(6);
    const hits = { p1: 0, p2: 0 };
    for (let i = 0; i < 6 && state.stage !== "over"; i += 1) {
      const seat = state.turn;
      state = throwAim(state, seat, hitFor(state, seat));
      hits[seat] += 1;
      if (state.stage === "beat") state = run(state, BEAT_TICKS);
    }
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(hits).toEqual({ p1: 3, p2: 2 });
  });

  it("ends a capped round on health, and level health is a drawn round", () => {
    const base = {
      ...startState(2),
      throws: { p1: MAX_THROWS, p2: MAX_THROWS - 1 },
      turn: "p2",
    } as SnowState;
    const timeout = (state: SnowState) => run(state, AIM_TICKS);
    const lead = timeout({ ...base, health: { p1: 60, p2: 90 } });
    expect(core.outcome(lead)).toEqual({ winner: "p2" });
    const behind = timeout({ ...base, health: { p1: 90, p2: 60 } });
    expect(core.outcome(behind)).toEqual({ winner: "p1" });
    const level = timeout({ ...base, health: { p1: 70, p2: 70 } });
    expect(core.outcome(level)).toEqual({ winner: "draw" });
    expect(level.stage).toBe("over");
    expect(level.throws.p2).toBe(MAX_THROWS);
  });

  it("ends the round on health after the last landing too", () => {
    const state = {
      ...startState(2),
      throws: { p1: MAX_THROWS - 1, p2: MAX_THROWS },
      health: { p1: 50, p2: 80 },
    } as SnowState;
    const miss = findAim(
      frameOf(state, "p1"),
      (s) =>
        s.end === "ground" &&
        !splashDamage(frameOf(state, "p1"), s.landing).rival &&
        !splashDamage(frameOf(state, "p1"), s.landing).own,
    );
    const done = throwAim(state, "p1", miss.aim);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
  });
});

describe("snow fight: the aim timer", () => {
  it("throws the held pull when the 8 s run out", () => {
    const state = startState(6);
    const pull = aimToPull(findAim(frameOf(state, "p1"), (s) => s.end === "hit").aim);
    let held = apply(state, "p1", { type: "aim", dx: pull.dx, dy: pull.dy });
    held = run(held, AIM_TICKS - 1);
    expect(held.stage).toBe("aim");
    held = run(held, 1);
    expect(held.stage).toBe("flight");
    expect(held.ball?.seat).toBe("p1");
    expect(held.pull).toBeNull();
  });

  it("skips the turn when no pull is held, and a skipped turn counts as a throw", () => {
    const state = startState(6);
    const skipped = run(state, AIM_TICKS);
    expect(skipped).toMatchObject({ stage: "aim", turn: "p2", throws: { p1: 1, p2: 0 } });
    expect(skipped.last).toBeNull();
    const shortPull = run(apply(state, "p1", { type: "aim", dx: -1, dy: 1 }), AIM_TICKS);
    expect(shortPull.turn).toBe("p2");
    expect(shortPull.throws.p1).toBe(1);
    expect(shortPull.stageTick).toBe(AIM_TICKS);
  });

  it("a round of only skipped turns ends at the cap as a draw", () => {
    let state = startState(1);
    for (let i = 0; i < MAX_THROWS * 2; i += 1) state = run(state, AIM_TICKS);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });
});

describe("snow fight: the view", () => {
  it("gives the seat to move its pull and a preview of only the first 30% of the flight", () => {
    const state = startState(6);
    const aim = findAim(frameOf(state, "p1"), (s) => s.end === "ground" && s.steps > 90).aim;
    const pull = aimToPull(aim);
    const held = apply(state, "p1", { type: "aim", dx: pull.dx, dy: pull.dy });
    const mine = core.view(held, "p1");
    expect(mine.yourTurn).toBe(true);
    expect(mine.pull).toEqual(held.pull);
    expect(mine.aim?.power).toBeCloseTo(aim.power);
    const full = simulateThrow(mine.frame, aim);
    expect(mine.preview.length).toBeGreaterThan(2);
    expect(mine.preview.length).toBeLessThan(full.points.length / 3 / 2);
    expect(mine.preview).toEqual(previewDots(mine.frame, aim));
    const lastDot = mine.preview[mine.preview.length - 1];
    expect(lastDot).toBeDefined();
    expect(lastDot?.x).toBeLessThan((full.landing.x - 10) * 0.6 + 10);
    const theirs = core.view(held, "p2");
    expect(theirs.yourTurn).toBe(false);
    expect(theirs.pull).toBeNull();
    expect(theirs.preview).toEqual([]);
    expect(theirs.aim).toBeNull();
  });

  it("shows no preview for a short pull, and the time left to aim", () => {
    const state = run(apply(startState(6), "p1", { type: "aim", dx: -2, dy: 2 }), 60);
    const mine = core.view(state, "p1");
    expect(mine.preview).toEqual([]);
    expect(mine.aimLeft).toBe(AIM_TICKS - 60);
    expect(mine.stageAge).toBe(60);
    expect(mine.throwNo).toBe(0);
    const rolled = run(state, AIM_TICKS - 60);
    expect(core.view(rolled, "p2").aimLeft).toBe(AIM_TICKS);
  });

  it("draws the flight and the landing in each seat's own frame", () => {
    const state = startState(6);
    const found = findAim(frameOf(state, "p1"), (s) => s.end === "ground" && s.steps > 40);
    const pull = aimToPull(found.aim);
    let flying = apply(state, "p1", { type: "aim", dx: pull.dx, dy: pull.dy });
    flying = run(apply(flying, "p1", { type: "release" }), 20);
    const own = core.view(flying, "p1");
    const rival = core.view(flying, "p2");
    expect(own.ball).not.toBeNull();
    expect(own.aimLeft).toBe(0);
    expect(rival.ball?.x).toBeCloseTo(100 - (own.ball?.x ?? 0));
    expect(rival.ball?.y).toBeCloseTo(own.ball?.y ?? 0);
    expect(rival.trail).toHaveLength(own.trail.length);
    const done = runPast(flying, "flight");
    expect(core.view(done, "p1").last).toMatchObject({ byYou: true, end: "ground" });
    expect(core.view(done, "p2").last).toMatchObject({ byYou: false, end: "ground" });
    expect(core.view(done, "p2").last?.landing.x).toBeCloseTo(
      100 - (core.view(done, "p1").last?.landing.x ?? 0),
    );
    expect(core.view(done, "p2").lastOwn).toBeNull();
    expect(core.view(done, "p1").lastOwn?.byYou).toBe(true);
    expect(core.view(done, "p1").marks[0]?.byYou).toBe(true);
    expect(core.view(done, "p2").marks[0]?.byYou).toBe(false);
  });

  it("works in a whole match through the runner", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "playing" && guard < 400) {
      runner.tick();
      guard += 1;
    }
    expect(runner.submit("p2", { type: "aim", dx: -10, dy: 10 })).toBe(false);
    expect(runner.submit("p1", { type: "aim", dx: -10, dy: 10 })).toBe(true);
    expect(runner.view("p1")?.pull).toEqual({ dx: -10, dy: 10 });
  });
});
