import { describe, expect, it } from "vitest";
import { AIM_LIMIT_TICKS, CARD_TICKS, TRAIL_MAX } from "./constants";
import {
  act,
  advance,
  DUD,
  fire,
  holingShot,
  nextHole,
  playMatch,
  runUntil,
  settle,
  shoot,
  startState,
} from "./fixtures";
import { simulateShot } from "./flight";
import { PUTT_SHOT_CONFIG as config, core } from "./index";
import { apply, isLegal, outcome, releasedShot, step } from "./rules";
import { aimFor } from "./shot";
import type { PuttAction } from "./types";

const fresh = (seed = 1, first: "p1" | "p2" = "p1") => startState(config, seed, first);
const ctx = { rng: { next: () => 0.5 } as never };

describe("putt shot: set-up", () => {
  it("starts on hole 1 with both balls on the tee and the first seat to aim", () => {
    const s = fresh();
    expect(s.hole).toBe(0);
    expect(s.stage).toBe("aim");
    expect(s.turn).toBe("p1");
    expect(s.lies.p1).toEqual(s.lies.p2);
    expect(s.lies.p1.x).toBe(12);
    expect(s.used).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(s)).toBe("p1");
    expect(
      core.init({
        seed: 3,
        options: {},
        rng: { chance: () => true } as never,
        firstSeat: "p2",
        mode: "friend",
        level: null,
      }).turn,
    ).toBe("p2");
  });

  it("plays the same seven holes whatever the seed", () => {
    const a = fresh(1);
    const b = fresh(99);
    expect(a.courses).toHaveLength(7);
    expect(a.courses).toEqual(b.courses);
  });

  it("is a one-round scoring match of real-time steps", () => {
    expect(core.id).toBe("8-putt-shot");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });
});

describe("putt shot: illegal inputs", () => {
  const s = fresh();

  it("refuses the seat that is not to move", () => {
    expect(isLegal(s, "p2", { type: "aim", dx: -20, dy: 20 })).toBe(false);
    expect(core.isLegal(s, "p1", { type: "aim", dx: -20, dy: 20 })).toBe(true);
  });

  it("refuses a pull that is not a number", () => {
    expect(isLegal(s, "p1", { type: "aim", dx: Number.NaN, dy: 1 })).toBe(false);
    expect(isLegal(s, "p1", { type: "aim", dx: 1, dy: Number.POSITIVE_INFINITY })).toBe(false);
  });

  it("refuses to release or cancel with nothing pulled, and to hold on the pull input", () => {
    expect(isLegal(s, "p1", { type: "release" })).toBe(false);
    expect(isLegal(s, "p1", { type: "cancel" })).toBe(false);
    expect(isLegal(s, "p1", { type: "hold" })).toBe(false);
  });

  it("refuses an unknown action", () => {
    expect(isLegal(s, "p1", { type: "kick" } as unknown as PuttAction)).toBe(false);
  });

  it("refuses everything while the ball flies, rests or the card shows", () => {
    const flying = fire(s, DUD);
    expect(flying.stage).toBe("flight");
    for (const action of [{ type: "aim", dx: -20, dy: 20 }, { type: "release" }] as const) {
      expect(isLegal(flying, "p1", action)).toBe(false);
      expect(isLegal(flying, "p2", action)).toBe(false);
    }
    const resting = runUntil(flying, (x) => x.stage === "beat");
    expect(isLegal(resting, "p1", { type: "aim", dx: -20, dy: 20 })).toBe(false);
  });
});

describe("putt shot: a try", () => {
  it("keeps the pull while dragging and clears it on cancel", () => {
    const pulled = act(fresh(), { type: "aim", dx: -20, dy: 20 });
    expect(pulled.aim).toEqual({ dx: -20, dy: 20 });
    expect(pulled.stage).toBe("aim");
    const moved = act(pulled, { type: "aim", dx: -30, dy: 10 });
    expect(moved.aim).toEqual({ dx: -30, dy: 10 });
    expect(act(moved, { type: "cancel" }).aim).toBeNull();
  });

  it("cancels a pull shorter than 8 points on release and stays on the try", () => {
    const released = act(act(fresh(), { type: "aim", dx: -3, dy: 3 }), { type: "release" });
    expect(released.stage).toBe("aim");
    expect(released.aim).toBeNull();
    expect(released.used.p1).toBe(0);
    expect(releasedShot(act(fresh(), { type: "aim", dx: -3, dy: 3 }))).toBeNull();
  });

  it("launches on release: the try is used and the ball is in flight", () => {
    const s = fire(fresh(), { angle: Math.PI / 4, power: 0.3 });
    expect(s.stage).toBe("flight");
    expect(s.used).toEqual({ p1: 1, p2: 0 });
    expect(s.shot?.power).toBeCloseTo(0.3);
    expect(s.aim).toBeNull();
    expect(s.flight?.ball.vx).toBeGreaterThan(0);
  });

  it("lands exactly where the simulation says it will", () => {
    const start = fresh();
    const shot = { angle: 0.8, power: 0.42 };
    const expected = simulateShot(
      config,
      start.courses[0] as never,
      start.lies.p1,
      shot,
      start.tick,
    );
    const after = runUntil(fire(start, shot), (s) => s.stage === "beat");
    expect(after.last?.end).toBe(expected.end);
    expect(after.last?.to.x).toBeCloseTo(expected.pos.x, 9);
    expect(after.lies.p1.x).toBeCloseTo(expected.pos.x, 9);
  });

  it("hands the turn to the other seat after the result beat", () => {
    const beat = runUntil(fire(fresh(), DUD), (s) => s.stage === "beat");
    expect(beat.last).toMatchObject({ seat: "p1", end: "rest", lip: false, nudged: false });
    expect(beat.turn).toBe("p1");
    const next = settle(beat);
    expect(next.stage).toBe("aim");
    expect(next.turn).toBe("p2");
    expect(next.lies.p2.x).toBe(12);
    expect(next.lies.p1.x).toBeGreaterThan(12);
  });

  it("leaves a ball that leaves the course at its last lie and spends the try", () => {
    const beat = runUntil(
      fire(fresh(), { angle: Math.PI / 4, power: 1 }),
      (s) => s.stage === "beat",
    );
    expect(beat.last?.end).toBe("out");
    expect(beat.lies.p1.x).toBe(12);
    expect(beat.used.p1).toBe(1);
  });

  it("loses the try when 10 seconds pass without a pull", () => {
    const waiting = advance(fresh(), AIM_LIMIT_TICKS);
    expect(waiting.stage).toBe("aim");
    const lost = advance(waiting, 1);
    expect(lost.stage).toBe("beat");
    expect(lost.used.p1).toBe(1);
    expect(lost.last).toMatchObject({ seat: "p1", end: "timeout", power: 0 });
    expect(settle(lost).turn).toBe("p2");
  });

  it("fires a pull that is in place when the time runs out", () => {
    const pulled = act(fresh(), { type: "aim", dx: -30, dy: 30 });
    const fired = advance(pulled, AIM_LIMIT_TICKS + 1);
    expect(fired.stage).toBe("flight");
    expect(fired.used.p1).toBe(1);
  });

  it("shows the time left to aim and the pull only to the seat to move", () => {
    const pulled = act(advance(fresh(), 60), { type: "aim", dx: -30, dy: 30 });
    const mine = core.view(pulled, "p1");
    const theirs = core.view(pulled, "p2");
    expect(mine.pull).toEqual({ dx: -30, dy: 30 });
    expect(theirs.pull).toBeNull();
    expect(mine.timeLeft).toBe(AIM_LIMIT_TICKS - 60);
    expect(theirs.preview).toEqual([]);
  });

  it("keeps a dotted trail of at most 60 points while the ball flies", () => {
    let s = fire(fresh(), { angle: 0.9, power: 0.9 });
    let longest = 0;
    while (s.stage === "flight") {
      s = step(s);
      longest = Math.max(longest, s.trail.length);
    }
    expect(longest).toBeGreaterThan(5);
    expect(longest).toBeLessThanOrEqual(TRAIL_MAX);
  });
});

describe("putt shot: a hole", () => {
  it("skips a seat that has holed and keeps the other one trying up to 3 tries", () => {
    let s = fire(fresh(), holingShot(fresh()));
    s = settle(s);
    expect(s.holed).toEqual({ p1: true, p2: false });
    expect(s.turn).toBe("p2");
    s = shoot(s, DUD);
    expect(s.turn).toBe("p2");
    expect(s.used).toEqual({ p1: 1, p2: 1 });
    s = shoot(s, DUD);
    expect(s.turn).toBe("p2");
    s = shoot(s, DUD);
    expect(s.stage).toBe("card");
    expect(s.history).toHaveLength(1);
    expect(s.history[0]?.strokes).toEqual({ p1: 1, p2: 4 });
    expect(s.history[0]?.holed).toEqual({ p1: true, p2: false });
  });

  it("ends the hole when both seats have holed, whatever the tries left", () => {
    let s = shoot(fresh(), holingShot(fresh()));
    s = shoot(s, holingShot(s));
    expect(s.stage).toBe("card");
    expect(s.history[0]?.strokes).toEqual({ p1: 1, p2: 1 });
  });

  it("puts a holed ball in the cup and shows both holed", () => {
    const s = shoot(fresh(), holingShot(fresh()));
    const view = core.view(s, "p2");
    expect(view.balls.p1.holed).toBe(true);
    expect(view.balls.p1.x).toBe(72);
    expect(view.triesLeft).toEqual({ p1: 0, p2: 3 });
  });

  it("alternates which seat shoots first, hole by hole", () => {
    let s = shoot(fresh(), holingShot(fresh()));
    s = nextHole(shoot(s, holingShot(s)));
    expect(s.hole).toBe(1);
    expect(s.turn).toBe("p2");
    expect(s.used).toEqual({ p1: 0, p2: 0 });
    expect(s.lies.p1.x).toBe(12);
    s = shoot(s, holingShot(s));
    s = nextHole(shoot(s, holingShot(s)));
    expect(s.hole).toBe(2);
    expect(s.turn).toBe("p1");
  });

  it("shows the hole card for two seconds before the next hole", () => {
    let s = shoot(fresh(), holingShot(fresh()));
    s = shoot(s, holingShot(s));
    expect(s.stage).toBe("card");
    expect(advance(s, CARD_TICKS - 2).stage).toBe("card");
    expect(advance(s, CARD_TICKS).stage).toBe("aim");
  });
});

describe("putt shot: the match", () => {
  const holer = (s: Parameters<typeof holingShot>[0]) => holingShot(s);

  it("is won by the seat with fewer strokes over five holes", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p1" ? holer(s) : DUD));
    expect(end.stage).toBe("over");
    expect(end.hole).toBe(4);
    expect(end.history).toHaveLength(5);
    expect(end.winner).toBe("p1");
    expect(outcome(end)).toEqual({ winner: "p1" });
    expect(core.score?.(end)).toEqual({ p1: 5, p2: 20 });
    const other = playMatch(fresh(1, "p2"), (s) => (s.turn === "p2" ? holer(s) : DUD));
    expect(outcome(other)).toEqual({ winner: "p2" });
  });

  it("goes to sudden death on equal strokes and ends on the first hole one seat wins", () => {
    const end = playMatch(fresh(), (s) => (s.hole === 5 && s.turn === "p2" ? DUD : holer(s)));
    expect(end.history).toHaveLength(6);
    expect(end.hole).toBe(5);
    expect(end.winner).toBe("p1");
    expect(end.courses[5]?.name).toBe("High Shelf");
  });

  it("is a draw when both seats match every hole including the sudden-death holes", () => {
    const end = playMatch(fresh(), holer);
    expect(end.history).toHaveLength(7);
    expect(end.winner).toBe("draw");
    expect(outcome(end)).toEqual({ winner: "draw" });
    expect(core.actor(end)).toBeNull();
    expect(step(end).stage).toBe("over");
  });

  it("counts a hole not holed in 3 tries as 4 strokes", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p2" ? DUD : holer(s)));
    expect(end.history.every((h) => h.strokes.p2 === 4 && h.used.p2 === 3)).toBe(true);
  });

  it("has no outcome until the match is over", () => {
    expect(outcome(fresh())).toBeNull();
    expect(core.outcome(shoot(fresh(), DUD))).toBeNull();
  });

  it("lets a seat that never aims lose every try on the clock", () => {
    const end = playMatch(fresh(), (s) => (s.turn === "p1" ? null : holer(s)), 600);
    expect(end.winner).toBe("p2");
    expect(end.history[0]?.used.p1).toBe(3);
  });
});

describe("putt shot: determinism and purity", () => {
  it("plays the same match from the same seed and inputs", () => {
    const play = () => playMatch(fresh(7), (s) => (s.turn === "p1" ? holingShot(s) : DUD));
    expect(play()).toEqual(play());
  });

  it("never changes the state it is given", () => {
    const s = act(fresh(), { type: "aim", dx: -30, dy: 25 });
    const before = JSON.stringify(s);
    apply(s, "p1", { type: "release" });
    step(s);
    core.apply(s, "p1", { type: "aim", dx: 1, dy: 1 }, ctx);
    core.view(s, "p1");
    expect(JSON.stringify(s)).toBe(before);
  });

  it("offers a few legal actions for the seat to move and none for the other seat", () => {
    const s = fresh();
    expect(core.legalActions?.(s, "p2")).toEqual([]);
    const actions = core.legalActions?.(s, "p1") ?? [];
    expect(actions.length).toBeGreaterThan(3);
    expect(actions.every((a) => core.isLegal(s, "p1", a))).toBe(true);
    const aimed = act(s, { type: "aim", dx: aimFor(config, DUD).dx, dy: aimFor(config, DUD).dy });
    expect(core.legalActions?.(aimed, "p1")?.map((a) => a.type)).toContain("release");
  });
});
