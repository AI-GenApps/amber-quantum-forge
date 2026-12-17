import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { AIM_STEPS, BEAT_STEPS, FRAMES, ROLL_CAP_STEPS, ROLL_OFF_ATTEMPTS } from "./constants";
import {
  cardsAt,
  clearing,
  finishBeat,
  fresh,
  gutterRoll,
  makeRng,
  play,
  rackWith,
  rolled,
  settle,
  strike,
  swipe,
  thrower,
  wait,
  withRolls,
} from "./helpers.testkit";
import { core, isLegalBowling, meta as metadata } from "./index";
import { FULL_RACK } from "./lane";
import { scoreCard, totalOf } from "./scoring";
import type { BowlState } from "./types";

/** Plays whole frames with the same roll for the seat to move until the match is decided. */
const rollUntilOver = (
  state: BowlState,
  pick: (s: BowlState) => ReturnType<typeof strike>,
): BowlState => {
  let next = state;
  let guard = 0;
  while (core.outcome(next) === null) {
    guard += 1;
    if (guard > 100) throw new Error("the match did not end");
    next = rolled(next, pick(next));
  }
  return next;
};

describe("79 ten pin bowling: setup", () => {
  it("starts with a full rack on both lanes and the first seat to roll", () => {
    const state = fresh(3);
    expect(state.standing.p1.every(Boolean)).toBe(true);
    expect(state.standing.p2.every(Boolean)).toBe(true);
    expect(core.actor(state)).toBe("p1");
    expect(core.actor(fresh(3, "p2"))).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.kind).toBe("realtime");
  });

  it("is deterministic", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(rolled(fresh(4), swipe(1, 2, 0.4, 700))).toEqual(
      rolled(fresh(4), swipe(1, 2, 0.4, 700)),
    );
  });

  it("exposes catalog metadata", () => {
    expect(metadata).toMatchObject({
      id: 79,
      slug: "ten-pin-bowling",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("79-ten-pin-bowling");
  });
});

describe("79 ten pin bowling: rolling and legality", () => {
  it("lets only the seat to roll send a swipe, while it aims", () => {
    const state = fresh(1);
    expect(isLegalBowling(state, "p1", swipe())).toBe(true);
    expect(isLegalBowling(state, "p2", swipe())).toBe(false);
    const rolling = play(state, "p1", swipe());
    expect(core.actor(rolling)).toBeNull();
    expect(isLegalBowling(rolling, "p1", swipe())).toBe(false);
    expect(isLegalBowling(rolling, "p2", swipe())).toBe(false);
  });

  it("refuses a short, slow or backward swipe and any malformed input", () => {
    const state = fresh(1);
    const bad = [
      { ...swipe(), speed: 100 },
      { type: "roll", x: 0, dx: 0, dy: -20, curve: 0, speed: 900 },
      { type: "roll", x: 0, dx: 0, dy: 60, curve: 0, speed: 900 },
      { ...swipe(), x: Number.NaN },
      { type: "roll", x: 0 },
      { type: "throw" },
      { ...swipe(), dx: "3" },
      null,
      "roll",
    ];
    for (const action of bad) expect(isLegalBowling(state, "p1", action as never)).toBe(false);
    expect(() => play(state, "p1", { ...swipe(), speed: 100 })).toThrow(
      /ten pin bowling: p1 cannot play/,
    );
    expect(() => play(state, "p2", swipe())).toThrow();
  });

  it("does not change the state it is given", () => {
    const state = fresh(1);
    const copy = JSON.stringify(state);
    const rolling = play(state, "p1", swipe());
    wait(rolling, 40);
    expect(JSON.stringify(state)).toBe(copy);
    const midway = JSON.stringify(rolling);
    wait(rolling, 40);
    expect(JSON.stringify(rolling)).toBe(midway);
  });

  it("runs the ball down the lane, shows live pins, then a result beat of 0.6 s", () => {
    let state = play(fresh(1), "p1", swipe());
    expect(state.stage).toBe("roll");
    expect(state.rollSeq).toBe(1);
    expect(core.view(state, "p1").ball).toEqual({ x: 0, y: 0 });
    state = wait(state, 60);
    expect(core.view(state, "p2").ball?.y).toBeGreaterThan(50);
    expect(core.view(state, "p2").pins).toHaveLength(10);
    state = settle(state);
    expect(state.stage).toBe("beat");
    expect(state.sim).toBeNull();
    expect(state.rolls.p1).toHaveLength(1);
    expect(state.last).toMatchObject({ seat: "p1", pins: state.rolls.p1[0] });
    expect(wait(state, BEAT_STEPS - 1).stage).toBe("beat");
    expect(wait(state, BEAT_STEPS).stage).not.toBe("beat");
    expect(core.view(state, "p1").ball).toBeNull();
  });

  it("clamps an off-lane start and an extreme heading rather than refusing them", () => {
    const state = rolled(fresh(1), swipe(99, -80));
    expect(state.rolls.p1).toHaveLength(1);
  });

  it("counts a gutter ball as zero pins and leaves the rack full", () => {
    const state = settle(play(fresh(1), "p1", gutterRoll));
    expect(state.last).toMatchObject({ pins: 0, gutter: true, strike: false, spare: false });
    expect(state.standing.p1.every(Boolean)).toBe(true);
    expect(state.rolls.p1).toEqual([0]);
  });

  it("rolls a gutter ball by itself when the 8 seconds run out", () => {
    const state = fresh(1);
    expect(wait(state, AIM_STEPS - 1).stage).toBe("aim");
    const timedOut = wait(state, AIM_STEPS);
    expect(timedOut.stage).toBe("roll");
    const done = settle(timedOut);
    expect(done.last).toMatchObject({ pins: 0, gutter: true });
    expect(done.rolls.p1).toEqual([0]);
  });

  it("cuts a roll off that has not ended in time", () => {
    const rolling = play(fresh(1), "p1", swipe());
    const stuck = { ...rolling, stageTick: ROLL_CAP_STEPS - 1 };
    expect(wait(stuck, 1).stage).toBe("beat");
  });

  it("does nothing once the match is over", () => {
    const over = rollUntilOver(cardsAt(3), () => gutterRoll);
    expect(over.stage).toBe("over");
    expect(wait(over, 5)).toBe(over);
    expect(isLegalBowling(over, "p1", swipe())).toBe(false);
    expect(core.actor(over)).toBeNull();
  });
});

describe("79 ten pin bowling: frames and the order of play", () => {
  it("ends a frame on a strike and hands the lane to the other seat, who has its own full rack", () => {
    const first = rolled(fresh(1), strike());
    expect(first.rolls.p1).toEqual([10]);
    expect(first.last).toMatchObject({ seat: "p1", strike: true });
    expect(thrower(first)).toBe("p2");
    expect(first.standing.p1.some(Boolean)).toBe(false);
    expect(first.standing.p2.every(Boolean)).toBe(true);
  });

  it("flags a strike in the roll record", () => {
    const state = settle(play(fresh(1), "p1", strike()));
    expect(state.last).toMatchObject({ pins: 10, strike: true, spare: false });
  });

  it("gives a second roll on the pins left standing, then passes the frame", () => {
    let state = rolled(fresh(1), swipe(-9, 0, 0, 500));
    const left = state.standing.p1.filter(Boolean).length;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(10);
    // p1 rolled 1 of 2: still p1, on the pins left standing
    expect(thrower(state)).toBe("p1");
    expect(core.view(state, "p1")).toMatchObject({ frame: 1, rollNo: 2 });
    const second = play(state, "p1", swipe(0, 0, 0, 900));
    expect(second.sim?.pins.filter((pin) => pin.present)).toHaveLength(left);
    state = finishBeat(settle(second));
    expect(thrower(state)).toBe("p2");
    expect(state.rolls.p1).toHaveLength(2);
    // the rack is set again for the next frame of p1
    state = rolled(state, strike());
    expect(thrower(state)).toBe("p1");
    expect(state.standing.p1.every(Boolean)).toBe(true);
    expect(core.view(state, "p1")).toMatchObject({ frame: 2, rollNo: 1 });
  });

  it("alternates whole frames: seat 1 frame 1, seat 2 frame 1, seat 1 frame 2", () => {
    let state = fresh(1);
    const seats: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      seats.push(thrower(state));
      state = rolled(state, strike());
    }
    expect(seats).toEqual(["p1", "p2", "p1", "p2"]);
    expect(core.view(state, "p1").frame).toBe(3);
    const second = fresh(1, "p2");
    expect(thrower(rolled(second, strike()))).toBe("p1");
  });

  it("scores a spare on the clearing second roll", () => {
    const leave = rackWith(0);
    const state = withRolls(fresh(1), { p1: [9], p2: [] }, "p1", leave);
    const after = settle(play(state, "p1", clearing(leave)));
    expect(after.last).toMatchObject({ pins: 1, spare: true, strike: false });
    expect(scoreCard(after.rolls.p1)[0]?.mark).toBe("spare");
    expect(after.standing.p1.some(Boolean)).toBe(false);
  });

  it("scores the lone roll of a frame that missed the last pin as open", () => {
    const leave = rackWith(0);
    const after = settle(play(withRolls(fresh(1), { p1: [9] }, "p1", leave), "p1", gutterRoll));
    expect(after.last).toMatchObject({ pins: 0, spare: false });
    expect(scoreCard(after.rolls.p1)[0]?.mark).toBe("open");
  });

  it("shows the roll just made during the beat, and the frame and roll number of the aim", () => {
    const state = settle(play(fresh(1), "p1", swipe(-9, 0, 0, 500)));
    expect(core.view(state, "p1")).toMatchObject({
      frame: 1,
      rollNo: 1,
      stage: "beat",
      yourTurn: false,
    });
    const next = finishBeat(state);
    expect(core.view(next, "p2")).toMatchObject({ frame: 1, rollNo: 2, yourTurn: false });
    expect(core.view(next, "p1")).toMatchObject({ yourTurn: true });
  });
});

describe("79 ten pin bowling: the last frame", () => {
  it("gives two bonus rolls on fresh racks after a strike", () => {
    let state = cardsAt(3);
    state = rolled(state, strike());
    expect(thrower(state)).toBe("p1");
    expect(core.view(state, "p1")).toMatchObject({ frame: 4, rollNo: 2 });
    expect(state.standing.p1.every(Boolean)).toBe(true);
    state = rolled(state, strike());
    expect(thrower(state)).toBe("p1");
    expect(state.standing.p1.every(Boolean)).toBe(true);
    state = rolled(state, strike());
    expect(state.rolls.p1.slice(-3)).toEqual([10, 10, 10]);
    expect(totalOf(state.rolls.p1)).toBe(30);
    expect(thrower(state)).toBe("p2");
  });

  it("keeps the leave for the third roll when the second after a strike misses a pin", () => {
    let state = rolled(cardsAt(3), strike());
    state = rolled(state, swipe(-9, 0, 0, 500));
    const left = state.standing.p1.filter(Boolean).length;
    expect(thrower(state)).toBe("p1");
    expect(left).toBeGreaterThan(0);
    const third = play(state, "p1", swipe(0, 0, 0, 900));
    expect(third.sim?.pins.filter((pin) => pin.present)).toHaveLength(left);
  });

  it("gives one bonus roll on a fresh rack after a spare", () => {
    const leave = rackWith(0);
    let state = withRolls(
      cardsAt(3),
      { p1: [0, 0, 0, 0, 0, 0, 9], p2: [0, 0, 0, 0, 0, 0] },
      "p1",
      leave,
    );
    state = rolled(state, clearing(leave));
    expect(thrower(state)).toBe("p1");
    expect(state.standing.p1.every(Boolean)).toBe(true);
    expect(core.view(state, "p1")).toMatchObject({ frame: 4, rollNo: 3 });
    state = rolled(state, strike());
    expect(state.rolls.p1).toEqual([0, 0, 0, 0, 0, 0, 9, 1, 10]);
    expect(thrower(state)).toBe("p2");
    expect(totalOf(state.rolls.p1)).toBe(20);
  });

  it("ends an open last frame after two rolls", () => {
    let state = cardsAt(3);
    state = rolled(state, gutterRoll);
    expect(thrower(state)).toBe("p1");
    state = rolled(state, gutterRoll);
    expect(thrower(state)).toBe("p2");
    expect(scoreCard(state.rolls.p1)[3]?.mark).toBe("open");
  });

  it("lets the other seat roll its last frame, then ends the regulation", () => {
    let state = cardsAt(3);
    state = rolled(rolled(state, gutterRoll), gutterRoll);
    state = rolled(rolled(state, gutterRoll), gutterRoll);
    expect(state.rolls.p1).toHaveLength(FRAMES * 2);
    expect(state.rolls.p2).toHaveLength(FRAMES * 2);
  });
});

describe("79 ten pin bowling: deciding the match", () => {
  it("scores a perfect game of 120 and plays three roll-offs of strikes for a draw", () => {
    const state = rollUntilOver(fresh(1), () => strike());
    expect(state.rolls.p1).toEqual([10, 10, 10, 10, 10, 10]);
    expect(state.rolls.p2).toEqual([10, 10, 10, 10, 10, 10]);
    expect(core.score?.(state)).toEqual({ p1: 120, p2: 120 });
    expect(state.rollOff).toMatchObject({ attempt: ROLL_OFF_ATTEMPTS });
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("gives the match to the seat with the higher total", () => {
    const state = rollUntilOver(fresh(1), (s) => (thrower(s) === "p1" ? strike() : gutterRoll));
    expect(core.score?.(state)).toEqual({ p1: 120, p2: 0 });
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.rollOff).toBeNull();
    const reverse = rollUntilOver(fresh(1), (s) => (thrower(s) === "p2" ? strike() : gutterRoll));
    expect(core.outcome(reverse)).toEqual({ winner: "p2" });
    expect(core.view(reverse, "p1").winner).toBe("p2");
  });

  it("decides a win by a single pin", () => {
    const base = withRolls(
      cardsAt(3),
      { p1: [0, 0, 0, 0, 0, 0, 0], p2: [0, 0, 0, 0, 0, 0, 0] },
      "p2",
    );
    const state = { ...base, firstSeat: "p1" as const, standing: { p1: FULL_RACK, p2: FULL_RACK } };
    // p2 rolls its second roll of frame 4 (rack set again); p1 had 1 pin more
    const ahead = { ...state, rolls: { p1: [1, 0, 0, 0, 0, 0, 0, 0], p2: state.rolls.p2 } };
    const after = rolled(ahead, gutterRoll);
    expect(core.outcome(after)).toEqual({ winner: "p1" });
  });

  it("goes to a one-roll roll-off when the totals are level, and the higher pin count wins", () => {
    const level = cardsAt(3, "p2", "p1");
    const ready = withRolls(
      level,
      { p1: [0, 0, 0, 0, 0, 0, 0, 0], p2: [0, 0, 0, 0, 0, 0, 0] },
      "p2",
    );
    let state = rolled(ready, gutterRoll);
    expect(state.rollOff).toEqual({ attempt: 1, pins: { p1: null, p2: null } });
    expect(thrower(state)).toBe("p1");
    expect(core.view(state, "p1")).toMatchObject({
      frame: 0,
      attempt: 1,
      rollOffPins: { p1: null, p2: null },
    });
    expect(core.outcome(state)).toBeNull();
    state = rolled(state, strike());
    expect(thrower(state)).toBe("p2");
    expect(state.standing.p2.every(Boolean)).toBe(true);
    state = rolled(state, gutterRoll);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    // regulation rolls are untouched by the roll-off
    expect(state.rolls.p1).toHaveLength(8);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("lets the second seat win the roll-off, and repeats when level", () => {
    const level = cardsAt(3, "p2", "p1");
    const ready = withRolls(
      level,
      { p1: [0, 0, 0, 0, 0, 0, 0, 0], p2: [0, 0, 0, 0, 0, 0, 0] },
      "p2",
    );
    let state = rolled(ready, gutterRoll);
    state = rolled(rolled(state, gutterRoll), gutterRoll);
    expect(state.rollOff?.attempt).toBe(2);
    expect(core.outcome(state)).toBeNull();
    expect(thrower(state)).toBe("p1");
    state = rolled(rolled(state, gutterRoll), strike());
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("calls a draw after three level roll-offs", () => {
    const level = cardsAt(3, "p2", "p1");
    const ready = withRolls(
      level,
      { p1: [0, 0, 0, 0, 0, 0, 0, 0], p2: [0, 0, 0, 0, 0, 0, 0] },
      "p2",
    );
    let state = rolled(ready, gutterRoll);
    for (let attempt = 1; attempt <= ROLL_OFF_ATTEMPTS; attempt += 1) {
      expect(state.rollOff?.attempt).toBe(attempt);
      state = rolled(rolled(state, gutterRoll), gutterRoll);
    }
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });
});

describe("79 ten pin bowling: the view", () => {
  it("shows both lanes, both cards and the totals to both seats", () => {
    let state = rolled(fresh(1), strike());
    state = rolled(state, swipe(-9, 0, 0, 500));
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.cards).toEqual(theirs.cards);
    expect(mine.cards.p1[0]?.mark).toBe("strike");
    expect(mine.cards.p1[0]?.total).toBeNull();
    expect(mine.cards.p1[0]?.rolls).toEqual([10]);
    expect(mine.standing).toEqual(theirs.standing);
    expect(mine.totals).toEqual({ p1: 0, p2: 0 });
    expect(mine.you).toBe("p1");
    expect(theirs.you).toBe("p2");
    expect(mine.yourTurn).toBe(false);
    expect(theirs.yourTurn).toBe(true);
    expect(mine.pins).toEqual([]);
    expect(mine.aimAge).toBe(0);
    const later = wait(state, 20);
    expect(core.view(later, "p2").aimAge).toBe(20);
    expect(core.view(later, "p1").aimAge).toBe(20);
  });

  it("shows the pins of the lane in flight, with the standing ones marked", () => {
    const state = settle(play(fresh(1), "p1", swipe(0, 0, 0, 1200)));
    expect(state.sim).toBeNull();
    const rolling = wait(play(fresh(1), "p1", swipe(0, 0, 0, 1200)), 150);
    const view = core.view(rolling, "p2");
    expect(view.pins).toHaveLength(10);
    expect(view.pins.some((pin) => !pin.standing)).toBe(true);
    expect(view.rollSeq).toBe(1);
  });

  it("reports the winner to both seats once everything is played", () => {
    const over = rollUntilOver(cardsAt(3), () => gutterRoll);
    expect(core.view(over, "p1")).toMatchObject({ stage: "over", winner: "draw" });
  });
});

describe("79 ten pin bowling: through the runner", () => {
  it("plays a friend match with rolls sent like touches and replays from the same seed", () => {
    const run = () => {
      const runner = createMatchRunner({ core, seed: 21, mode: "friend", level: 2, makeRng });
      runner.begin();
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 200_000) {
        guard += 1;
        const { game, match } = runner.state();
        if (match.phase === "playing" && game?.stage === "aim" && game.stageTick > 10) {
          const seat = thrower(game);
          runner.submit(seat, swipe(seat === "p1" ? -2 : 2, seat === "p1" ? 1 : -1, 0.3, 800));
        }
        runner.tick();
      }
      return runner;
    };
    const a = run();
    expect(a.state().match.phase).toBe("match-end");
    expect(a.state().match.winner).not.toBeNull();
    expect(a.submit("p1", swipe())).toBe(false);
    expect(JSON.stringify(run().state().game)).toBe(JSON.stringify(a.state().game));
  });
});
