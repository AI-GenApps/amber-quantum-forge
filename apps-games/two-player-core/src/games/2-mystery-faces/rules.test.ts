import { describe, expect, it } from "vitest";
import { act, deepFreeze, fresh, makeRng, picked } from "./helpers.testkit";
import {
  candidatesAfter,
  core,
  type DeductionState,
  FACES,
  GRID_COLUMNS,
  GRID_ROWS,
  meta as metadata,
  positionLabel,
  QUESTIONS,
  roster,
  rosterError,
  yesCount,
} from "./index";

const ask = (question: number) => ({ kind: "ask", question }) as const;
const guess = (face: number) => ({ kind: "guess", face }) as const;
const done = { kind: "done" } as const;
const QUESTION = { hat: 0, beard: 2, bald: 4, blue: 12, any: 17 } as const;

describe("2 mystery faces: roster and questions", () => {
  it("has 30 faces with different trait combinations and no names", () => {
    expect(FACES).toHaveLength(30);
    expect(new Set(FACES.map((f) => JSON.stringify(f))).size).toBe(30);
    for (const face of FACES) {
      expect(Object.keys(face).sort()).toEqual(
        [
          "earrings",
          "eyes",
          "facialHair",
          "glasses",
          "hairColor",
          "hairShape",
          "hat",
          "skin",
        ].sort(),
      );
      expect(face.hairShape === "bald").toBe(face.hairColor === "none");
    }
  });

  it("has 18 questions and every one splits the roster between 3 and 27 faces", () => {
    expect(QUESTIONS).toHaveLength(18);
    expect(rosterError(roster, 3, 27)).toBeNull();
    const all = FACES.map((_, id) => id);
    for (let q = 0; q < QUESTIONS.length; q += 1) {
      const yes = yesCount(roster, q, all);
      expect(yes).toBeGreaterThanOrEqual(3);
      expect(yes).toBeLessThanOrEqual(27);
    }
    expect(rosterError(roster, 10, 20)).toMatch(/says yes to/);
  });

  it("labels the 5 by 6 grid A1 to E6", () => {
    expect(GRID_COLUMNS * GRID_ROWS).toBe(30);
    expect(positionLabel(0)).toBe("A1");
    expect(positionLabel(4)).toBe("E1");
    expect(positionLabel(5)).toBe("A2");
    expect(positionLabel(29)).toBe("E6");
    expect(() => positionLabel(30)).toThrow(RangeError);
    expect(() => positionLabel(-1)).toThrow(RangeError);
    expect(() => positionLabel(1.5)).toThrow(RangeError);
  });

  it("describes the game for the catalog", () => {
    expect(metadata).toEqual({
      id: 2,
      slug: "mystery-faces",
      name: "Mystery Faces",
      arch: "OT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("2-mystery-faces");
    expect(core.kind).toBe("turn");
    expect(core.passDevice).toBe(true);
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
  });
});

describe("2 mystery faces: picking and asking", () => {
  it("lets each seat pick in turn, the first seat first, then the first seat asks", () => {
    for (const first of ["p1", "p2"] as const) {
      const other = first === "p1" ? "p2" : "p1";
      let state = fresh(first);
      expect(core.actor(state)).toBe(first);
      expect(state.phase).toBe("pick");
      state = act(state, first, { kind: "pick", face: 5 });
      expect(core.actor(state)).toBe(other);
      expect(state.phase).toBe("pick");
      state = act(state, other, { kind: "pick", face: 9 });
      expect(state.phase).toBe("ask");
      expect(core.actor(state)).toBe(first);
      expect(state.secrets).toEqual({ [first]: 5, [other]: 9 });
    }
  });

  it("deals a fresh permutation of the faces each round", () => {
    const layouts = new Set<string>();
    for (let seed = 1; seed <= 10; seed += 1) {
      const layout = fresh("p1", seed).layout;
      expect([...layout].sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i));
      layouts.add(layout.join(","));
    }
    expect(layouts.size).toBeGreaterThan(8);
  });

  it("answers a question honestly about the rival's face and then waits for done", () => {
    const state = picked("p1", 3, 1); // p2 secretly holds face 1 (black hair, beard, hat)
    const asked = act(state, "p1", ask(QUESTION.beard));
    expect(asked.asked.p1).toEqual([{ question: QUESTION.beard, answer: true }]);
    expect(asked.phase).toBe("answered");
    expect(core.actor(asked)).toBe("p1");
    expect(core.legalActions?.(asked, "p1")).toEqual([done]);
    const next = act(asked, "p1", done);
    expect(next.turn).toBe("p2");
    expect(next.phase).toBe("ask");
    const second = act(next, "p2", ask(QUESTION.hat)); // p1 holds face 3 (no hat)
    expect(second.asked.p2).toEqual([{ question: QUESTION.hat, answer: false }]);
    expect(second.asked.p1).toHaveLength(1);
  });

  it("filters the candidates by the answers", () => {
    let state = picked("p1", 3, 1);
    state = act(state, "p1", ask(QUESTION.beard));
    const afterBeard = core.view(state, "p1").candidates;
    expect(afterBeard.length).toBe(
      yesCount(
        roster,
        QUESTION.beard,
        FACES.map((_, i) => i),
      ),
    );
    expect(afterBeard).toContain(1);
    state = act(act(state, "p1", done), "p2", ask(QUESTION.bald));
    state = act(act(state, "p2", done), "p1", ask(QUESTION.bald));
    const narrowed = core.view(state, "p1").candidates;
    expect(narrowed).toEqual(candidatesAfter(roster, state.asked.p1));
    expect(narrowed).toContain(1);
    expect(narrowed.length).toBeLessThan(afterBeard.length);
  });

  it("lists the unasked questions and the candidate faces as legal actions", () => {
    let state = picked("p1", 3, 1);
    expect(core.legalActions?.(state, "p1")).toHaveLength(18 + 30);
    state = act(state, "p1", ask(QUESTION.beard));
    state = act(act(state, "p1", done), "p2", ask(QUESTION.hat));
    state = act(state, "p2", done);
    const actions = core.legalActions?.(state, "p1") ?? [];
    const questions = actions.filter((a) => a.kind === "ask");
    const guesses = actions.filter((a) => a.kind === "guess");
    expect(questions).toHaveLength(17);
    expect(questions).not.toContainEqual(ask(QUESTION.beard));
    expect(guesses.length).toBe(core.view(state, "p1").candidates.length);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });

  it("does not change the state it is given", () => {
    const state = deepFreeze(picked("p1", 3, 1));
    expect(() => act(state, "p1", ask(0))).not.toThrow();
    expect(() => act(state, "p1", guess(1))).not.toThrow();
  });
});

describe("2 mystery faces: guessing", () => {
  it("wins the round at once for a correct guess", () => {
    const state = act(picked("p1", 3, 11), "p1", guess(11));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.phase).toBe("over");
    expect(core.actor(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("loses the round at once for a wrong guess", () => {
    const state = act(picked("p1", 3, 11), "p1", guess(12));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 1 });
    expect(state.guess).toEqual({ seat: "p1", face: 12 });
  });

  it("lets the second seat win by guessing on its turn", () => {
    let state = picked("p1", 3, 11);
    state = act(act(state, "p1", ask(QUESTION.hat)), "p1", done);
    state = act(state, "p2", guess(3));
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("allows a hopeless guess of a face already ruled out, which then loses", () => {
    let state = picked("p1", 3, 1); // rival holds a bearded face
    state = act(act(state, "p1", ask(QUESTION.beard)), "p1", done);
    state = act(state, "p2", ask(QUESTION.hat));
    state = act(state, "p2", done);
    const ruledOut = FACES.findIndex((f) => f.facialHair !== "beard");
    expect(core.view(state, "p1").candidates).not.toContain(ruledOut);
    expect(core.isLegal(state, "p1", guess(ruledOut))).toBe(true);
    expect(core.outcome(act(state, "p1", guess(ruledOut)))).toEqual({ winner: "p2" });
  });

  it("can have both seats hold the same face", () => {
    const state = act(picked("p1", 7, 7), "p1", guess(7));
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });
});

describe("2 mystery faces: privacy", () => {
  it("never puts the rival's secret in a seat's view before the round is over", () => {
    const state = picked("p1", 3, 11);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.secret).toBe(3);
    expect(v2.secret).toBe(11);
    expect(v1.reveal).toBeNull();
    expect(JSON.stringify(v1)).not.toContain('"secrets"');
    const swapped = { ...state, secrets: { p1: 3, p2: 20 } as DeductionState["secrets"] };
    expect(core.view(swapped, "p1")).toEqual(v1);
  });

  it("does not show the rival's pick during the pick phase", () => {
    const state = act(fresh("p1"), "p1", { kind: "pick", face: 8 });
    expect(core.view(state, "p2").secret).toBeNull();
    expect(core.view(state, "p2").rivalPicked).toBe(true);
    expect(core.view(state, "p1").rivalPicked).toBe(false);
    expect(core.view(state, "p2").candidates).toHaveLength(30);
  });

  it("shows the questions the rival asked and reveals both secrets at the end", () => {
    let state = picked("p1", 3, 11);
    state = act(act(state, "p1", ask(QUESTION.hat)), "p1", done);
    state = act(state, "p2", guess(3));
    const view = core.view(state, "p1");
    expect(view.askedOfMe).toEqual([]);
    expect(view.asked).toEqual([{ question: QUESTION.hat, answer: false }]);
    expect(view.reveal).toEqual({ p1: 3, p2: 11 });
    expect(core.view(state, "p2").askedOfMe).toEqual(view.asked);
    expect(view.winner).toBe("p2");
  });
});

describe("2 mystery faces: illegal inputs", () => {
  it("refuses the seat that is not on turn", () => {
    const state = fresh("p1");
    expect(core.isLegal(state, "p2", { kind: "pick", face: 0 })).toBe(false);
    expect(() => act(state, "p2", { kind: "pick", face: 0 })).toThrow(/not this seat's turn/);
  });

  it("refuses a pick outside the roster, a fractional one, and a second pick", () => {
    const state = fresh("p1");
    for (const face of [-1, 30, 1.5, Number.NaN]) {
      expect(core.isLegal(state, "p1", { kind: "pick", face })).toBe(false);
    }
    expect(core.isLegal(picked(), "p1", { kind: "pick", face: 0 })).toBe(false);
  });

  it("refuses asking or guessing while a secret is still to be picked", () => {
    const state = fresh("p1");
    expect(core.isLegal(state, "p1", ask(0))).toBe(false);
    expect(core.isLegal(state, "p1", guess(0))).toBe(false);
    expect(core.isLegal(state, "p1", done)).toBe(false);
  });

  it("refuses an unknown question, a repeated question and a question after the answer", () => {
    let state = picked();
    expect(core.isLegal(state, "p1", ask(18))).toBe(false);
    expect(core.isLegal(state, "p1", ask(-1))).toBe(false);
    state = act(state, "p1", ask(0));
    expect(core.isLegal(state, "p1", ask(1))).toBe(false); // must tap done first
    expect(core.isLegal(state, "p1", guess(0))).toBe(false);
    state = act(state, "p1", done);
    state = act(act(state, "p2", ask(0)), "p2", done);
    expect(core.isLegal(state, "p1", ask(0))).toBe(false); // already asked this round
    expect(core.isLegal(state, "p1", ask(1))).toBe(true);
  });

  it("refuses a guess outside the roster", () => {
    const state = picked();
    expect(core.isLegal(state, "p1", guess(30))).toBe(false);
    expect(core.isLegal(state, "p1", guess(-2))).toBe(false);
  });

  it("refuses everything after the round is over, and unknown actions", () => {
    const over = act(picked(), "p1", guess(0));
    expect(core.isLegal(over, "p1", ask(0))).toBe(false);
    expect(core.isLegal(over, "p2", done)).toBe(false);
    expect(core.legalActions?.(over, "p1")).toEqual([]);
    expect(() => act(over, "p1", ask(0))).toThrow(/round is over/);
    expect(core.isLegal(picked(), "p1", { kind: "wave" } as never)).toBe(false);
  });
});

describe("2 mystery faces: determinism", () => {
  it("gives the same round for the same seed", () => {
    expect(fresh("p1", 9)).toEqual(fresh("p1", 9));
    expect(fresh("p1", 9).layout).not.toEqual(fresh("p1", 10).layout);
  });

  it("plays a random round to a decided result", () => {
    const rng = makeRng(5);
    let state = fresh("p2", 5);
    let guard = 0;
    while (core.outcome(state) === null && guard < 300) {
      const seat = core.actor(state);
      if (seat === null || seat === "both") throw new Error("no actor");
      const options = core.legalActions?.(state, seat) ?? [];
      state = core.apply(state, seat, rng.pick(options), { rng });
      guard += 1;
    }
    expect(core.outcome(state)).not.toBeNull();
  });
});
