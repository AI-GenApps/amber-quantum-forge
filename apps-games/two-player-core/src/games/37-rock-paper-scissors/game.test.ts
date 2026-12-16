import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import type { Seat } from "../../match/seats";
import {
  BEAT_TICKS,
  BEATS,
  core,
  counterOf,
  createRpsCore,
  isPick,
  judge,
  meta,
  PICK_TICKS,
  PICKS,
  type Pick,
  REVEAL_TICKS,
  type RpsState,
} from "./index";
import { apply, initialState } from "./state";

const { createRng } = await import("@web-games/kit");

const ctx = { rng: createRng(1) };
const fresh = (): RpsState =>
  core.init({
    seed: 1,
    options: {},
    rng: createRng(1),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const lock = (state: RpsState, seat: Seat, pick: Pick): RpsState =>
  core.apply(state, seat, { pick }, ctx);

const stepN = (state: RpsState, n: number): RpsState => {
  let next = state;
  for (let i = 0; i < n; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** Both seats lock, the span closes and the reveal runs to its end. */
const throwOnce = (p1: Pick | null, p2: Pick | null, state = fresh()): RpsState => {
  let next = state;
  if (p1) next = lock(next, "p1", p1);
  if (p2) next = lock(next, "p2", p2);
  return stepN(next, PICK_TICKS + REVEAL_TICKS);
};

describe("37 rock paper scissors: metadata and timing", () => {
  it("describes the game", () => {
    expect(meta).toEqual({
      id: 37,
      slug: "rock-paper-scissors",
      name: "Rock Paper Scissors",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("37-rock-paper-scissors");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.passDevice).toBeUndefined();
  });

  it("uses three beats of 0.7 s: 126 steps, then a 1.2 s reveal", () => {
    expect(BEAT_TICKS).toBe(42);
    expect(PICK_TICKS).toBe(126);
    expect(REVEAL_TICKS).toBe(72);
  });
});

describe("37 rock paper scissors: rules", () => {
  it("rock beats scissors, scissors beats paper, paper beats rock", () => {
    expect(BEATS).toEqual({ rock: "scissors", scissors: "paper", paper: "rock" });
    for (const pick of PICKS) expect(BEATS[counterOf(pick)]).toBe(pick);
  });

  it.each(PICKS.flatMap((a) => PICKS.map((b) => [a, b] as const)))("%s against %s", (a, b) => {
    const expected = a === b ? "tie" : BEATS[a] === b ? "p1" : "p2";
    expect(judge(a, b)).toBe(expected);
    const state = throwOnce(a, b);
    if (expected === "tie") {
      expect(core.outcome(state)).toBeNull();
    } else {
      expect(core.outcome(state)).toEqual({ winner: expected });
    }
  });

  it("a seat that locked beats a seat that did not; nobody locking is a tie", () => {
    expect(judge("rock", null)).toBe("p1");
    expect(judge(null, "paper")).toBe("p2");
    expect(judge(null, null)).toBe("tie");
    expect(core.outcome(throwOnce("scissors", null))).toEqual({ winner: "p1" });
    expect(core.outcome(throwOnce(null, "scissors"))).toEqual({ winner: "p2" });
    expect(core.outcome(throwOnce(null, null))).toBeNull();
  });

  it("a tie opens a fresh span at once and remembers the tied throw", () => {
    const state = throwOnce("rock", "rock");
    expect(state.phase).toBe("pick");
    expect(state.tick).toBe(0);
    expect(state.throwNo).toBe(1);
    expect(state.picks).toEqual({ p1: null, p2: null });
    expect(state.past).toEqual([{ p1: "rock", p2: "rock", result: "tie" }]);
    expect(core.actor(state)).toBe("both");
    // And the next throw can still be won.
    expect(core.outcome(throwOnce("paper", "rock", state))).toEqual({ winner: "p1" });
  });

  it("keeps replaying ties without ever ending the round", () => {
    let state = fresh();
    for (let i = 0; i < 4; i += 1) state = throwOnce("paper", "paper", state);
    expect(state.throwNo).toBe(4);
    expect(core.outcome(state)).toBeNull();
  });

  it("shows the choices for the reveal before the round is decided", () => {
    let state = lock(lock(fresh(), "p1", "rock"), "p2", "scissors");
    state = stepN(state, PICK_TICKS);
    expect(state.phase).toBe("reveal");
    expect(core.outcome(state)).toBeNull();
    expect(core.view(state, "p1").revealed).toEqual({ p1: "rock", p2: "scissors", result: "p1" });
    state = stepN(state, REVEAL_TICKS - 1);
    expect(core.outcome(state)).toBeNull();
    state = stepN(state, 1);
    expect(state.phase).toBe("done");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(stepN(state, 10)).toBe(state);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    lock(state, "p1", "rock");
    stepN(state, 5);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("37 rock paper scissors: illegal input", () => {
  it("a seat cannot change its mind", () => {
    const state = lock(fresh(), "p1", "rock");
    expect(core.isLegal(state, "p1", { pick: "paper" })).toBe(false);
    expect(core.isLegal(state, "p1", { pick: "rock" })).toBe(false);
    expect(core.isLegal(state, "p2", { pick: "paper" })).toBe(true);
    expect(() => apply(state, "p1", { pick: "paper" })).toThrow(/cannot lock paper/);
  });

  it("refuses anything that is not one of the three choices", () => {
    const state = fresh();
    for (const pick of ["lizard", "", "ROCK", 1, null, undefined]) {
      expect(core.isLegal(state, "p1", { pick } as unknown as { pick: Pick })).toBe(false);
      expect(isPick(pick)).toBe(false);
    }
    expect(core.isLegal(state, "p1", null as unknown as { pick: Pick })).toBe(false);
    expect(core.isLegal(state, "p3" as Seat, { pick: "rock" })).toBe(false);
  });

  it("refuses picks once the span has closed, during the reveal and after the round", () => {
    const reveal = stepN(fresh(), PICK_TICKS);
    expect(core.isLegal(reveal, "p1", { pick: "rock" })).toBe(false);
    const done = throwOnce("rock", "scissors");
    expect(core.isLegal(done, "p2", { pick: "rock" })).toBe(false);
    expect(() => apply(done, "p2", { pick: "rock" })).toThrow(RangeError);
  });

  it("accepts a pick on the very last step of the span", () => {
    const state = stepN(fresh(), PICK_TICKS - 1);
    expect(core.isLegal(state, "p1", { pick: "rock" })).toBe(true);
    expect(core.outcome(stepN(lock(state, "p1", "rock"), 1 + REVEAL_TICKS))).toEqual({
      winner: "p1",
    });
  });

  it("the runner drops a second lock from the same seat", () => {
    const runner = createMatchRunner({
      core: createRpsCore(),
      seed: 4,
      mode: "friend",
      makeRng: createRng,
    });
    runner.begin();
    while (runner.state().match.phase !== "playing") runner.tick();
    expect(runner.submit("p1", { pick: "rock" })).toBe(true);
    expect(runner.submit("p1", { pick: "paper" })).toBe(false);
    expect(runner.submit("p2", { pick: "bogus" as Pick })).toBe(false);
    expect(runner.submit("p2", { pick: "paper" })).toBe(true);
  });
});

describe("37 rock paper scissors: view and determinism", () => {
  it("never shows the rival's choice before the reveal", () => {
    const state = lock(lock(fresh(), "p1", "rock"), "p2", "paper");
    const p1 = core.view(state, "p1");
    expect(p1).toMatchObject({ you: "p1", own: "rock", rivalLocked: true, revealed: null });
    expect(JSON.stringify(p1)).not.toContain("paper");
    const p2 = core.view(state, "p2");
    expect(p2).toMatchObject({ own: "paper", rivalLocked: true });
    expect(JSON.stringify(p2)).not.toContain("rock");
    expect(core.view(fresh(), "p2").rivalLocked).toBe(false);
  });

  it("counts 3, 2, 1 across the span and 0 on the reveal", () => {
    const beats = [0, BEAT_TICKS, BEAT_TICKS * 2, PICK_TICKS - 1].map(
      (n) => core.view(stepN(fresh(), n), "p1").beat,
    );
    expect(beats).toEqual([3, 2, 1, 1]);
    expect(core.view(stepN(fresh(), PICK_TICKS), "p1").beat).toBe(0);
  });

  it("starts from the same state every round", () => {
    expect(fresh()).toEqual(initialState());
  });

  it("is deterministic: the same seed and inputs give the same match", () => {
    const run = () => {
      const runner = createMatchRunner({
        core: createRpsCore(),
        seed: 12,
        mode: "bot",
        level: 3,
        makeRng: createRng,
      });
      runner.begin();
      for (let i = 0; i < 20_000 && runner.state().match.phase !== "match-end"; i += 1) {
        if (i % 97 === 0) runner.submit("p1", { pick: PICKS[i % 3] as Pick });
        runner.tick();
      }
      return { log: runner.log(), match: runner.state().match };
    };
    const a = run();
    expect(a.match.phase).toBe("match-end");
    expect(a).toEqual(run());
  });
});
