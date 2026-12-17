import { describe, expect, it } from "vitest";
import { answer, fresh, right, score, wait, wrong } from "./helpers.testkit";
import { core, metadata } from "./index";
import { MAX_QUESTIONS, OPEN_TICKS, REVEAL_TICKS, TARGET_POINTS } from "./rules";

describe("56 quick math: metadata and setup", () => {
  it("exports the id, kind, a single first-to-10 round and the catalog metadata", () => {
    expect(core.id).toBe("56-quick-math");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 56,
      slug: "quick-math",
      name: "Quick Math",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("opens question 1 for both seats", () => {
    const state = fresh();
    expect(state.index).toBe(1);
    expect(state.phase).toBe("open");
    expect(state.timer).toBe(OPEN_TICKS);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("shows both seats the same expression and options, and never the true answer", () => {
    const state = fresh();
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect({ ...one, you: "p2" }).toEqual(two);
    expect(one.options).toEqual(state.question.options);
    expect(one.text).toBe(`${state.question.a} ${state.question.op} ${state.question.b}`);
    expect(one.timeLeft).toBe(OPEN_TICKS);
    expect(one.target).toBe(TARGET_POINTS);
    expect(JSON.stringify(one)).not.toContain("correct");
  });
});

describe("56 quick math: answering", () => {
  it("scores the seat that taps the right answer", () => {
    const state = fresh();
    const next = answer(state, "p2", right(state));
    expect(next.scores).toEqual({ p1: 0, p2: 1 });
    expect(next.phase).toBe("reveal");
    expect(next.reveal).toEqual({
      seat: "p2",
      pick: state.question.correct,
      correct: state.question.correct,
      award: "p2",
    });
    expect(core.view(next, "p1").reveal?.award).toBe("p2");
    expect(core.view(next, "p1").timeLeft).toBe(0);
  });

  it("gives the rival the point when the answer is wrong", () => {
    const state = fresh();
    const next = answer(state, "p1", wrong(state));
    expect(next.scores).toEqual({ p1: 0, p2: 1 });
    expect(next.reveal?.seat).toBe("p1");
    expect(next.reveal?.award).toBe("p2");
  });

  it("closes the question on the first answer: the second answer is illegal, ties go to the first", () => {
    const state = fresh();
    const next = answer(state, "p1", right(state));
    expect(core.isLegal(next, "p2", right(state))).toBe(false);
    expect(core.isLegal(next, "p1", right(state))).toBe(false);
    expect(core.actor(next)).toBeNull();
    expect(() => answer(next, "p2", right(state))).toThrow(/cannot answer/);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const snapshot = JSON.stringify(state);
    answer(state, "p1", right(state));
    wait(state, 100);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("56 quick math: illegal input", () => {
  const state = fresh();
  it.each([-1, 3, 7, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects option %s", (option) => {
    expect(core.isLegal(state, "p1", { answer: option })).toBe(false);
  });

  it.each([0, 1, 2])("accepts option %s from either seat", (option) => {
    expect(core.isLegal(state, "p1", { answer: option })).toBe(true);
    expect(core.isLegal(state, "p2", { answer: option })).toBe(true);
  });

  it("rejects malformed actions", () => {
    expect(core.isLegal(state, "p1", { answer: "1" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", {} as never)).toBe(false);
    expect(core.isLegal(state, "p1", undefined as never)).toBe(false);
  });

  it("rejects answers while the result shows and after the match is decided", () => {
    const shown = answer(state, "p1", right(state));
    expect(core.isLegal(shown, "p2", { answer: 0 })).toBe(false);
    expect(core.isLegal({ ...state, winner: "p1" }, "p2", { answer: 0 })).toBe(false);
  });
});

describe("56 quick math: the clock", () => {
  it("drops a question nobody answers in 8 seconds with no points", () => {
    const state = fresh();
    const almost = wait(state, OPEN_TICKS - 1);
    expect(almost.phase).toBe("open");
    const timedOut = wait(almost, 1);
    expect(timedOut.phase).toBe("reveal");
    expect(timedOut.scores).toEqual({ p1: 0, p2: 0 });
    expect(timedOut.reveal).toEqual({
      seat: null,
      pick: null,
      correct: state.question.correct,
      award: null,
    });
    expect(core.outcome(timedOut)).toBeNull();
  });

  it("shows the result for 0.8 s, then opens the next question", () => {
    const state = answer(fresh(), "p1", right(fresh()));
    const holding = wait(state, REVEAL_TICKS - 1);
    expect(holding.phase).toBe("reveal");
    expect(holding.index).toBe(1);
    const next = wait(holding, 1);
    expect(next.phase).toBe("open");
    expect(next.index).toBe(2);
    expect(next.timer).toBe(OPEN_TICKS);
    expect(next.reveal).toBeNull();
    expect(next.scores).toEqual({ p1: 1, p2: 0 });
  });

  it("counts the steps played", () => {
    expect(wait(fresh(), 7).tick).toBe(7);
  });

  it("deals the same questions for the same seed, whoever answers", () => {
    const a = score(fresh(4), "p1", 9);
    const b = score(fresh(4), "p2", 9);
    expect(a.question).toEqual(b.question);
    expect(fresh(4).question).not.toEqual(fresh(5).question);
    expect(score(fresh(4), "p1", 9).question).not.toEqual(score(fresh(4), "p1", 10).question);
  });
});

describe("56 quick math: winning", () => {
  const race = (seat: "p1" | "p2", points: number) => {
    let state = fresh(3);
    for (let i = 0; i < points; i += 1) state = score(state, seat);
    return state;
  };

  it("is not decided at 9 points", () => {
    const state = race("p1", TARGET_POINTS - 1);
    expect(state.scores.p1).toBe(9);
    expect(core.outcome(state)).toBeNull();
  });

  it("goes to the first seat to 10 points", () => {
    const state = race("p2", TARGET_POINTS);
    expect(state.winner).toBe("p2");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(core.view(state, "p1").winner).toBe("p2");
  });

  it("counts a rival's wrong answer toward the winner", () => {
    let state = race("p1", 9);
    const last = wait(state, 0);
    state = answer(last, "p2", wrong(last));
    expect(state.scores.p1).toBe(10);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("stops the clock once decided", () => {
    const state = race("p1", TARGET_POINTS);
    const later = wait(state, 500);
    expect(later.phase).toBe("reveal");
    expect(later.index).toBe(state.index);
    expect(later.tick).toBe(state.tick + 500);
  });
});

describe("56 quick math: the question cap", () => {
  const idle = (answered: ("p1" | "p2" | null)[]) => {
    let state = fresh(6);
    for (const seat of answered) {
      state = seat === null ? wait(state, OPEN_TICKS + 48) : score(state, seat);
    }
    return state;
  };

  it("ends a match nobody answers as a draw after 40 questions", () => {
    const state = wait(fresh(), MAX_QUESTIONS * (OPEN_TICKS + REVEAL_TICKS) - REVEAL_TICKS);
    expect(state.index).toBe(MAX_QUESTIONS);
    expect(state.winner).toBe("draw");
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("gives the cap to the leader on points", () => {
    const answers = Array.from({ length: MAX_QUESTIONS - 1 }, (_, i) => (i < 3 ? "p2" : null));
    const state = idle(answers as ("p1" | "p2" | null)[]);
    const last = wait(state, OPEN_TICKS);
    expect(last.winner).toBe("p2");
    expect(core.outcome(last)).toEqual({ winner: "p2" });
  });

  it("gives the cap to seat 1 when seat 1 leads", () => {
    const answers = Array.from({ length: MAX_QUESTIONS - 1 }, (_, i) => (i < 2 ? "p1" : null));
    const last = wait(idle(answers as ("p1" | "p2" | null)[]), OPEN_TICKS);
    expect(last.winner).toBe("p1");
  });
});
