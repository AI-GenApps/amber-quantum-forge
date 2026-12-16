import { describe, expect, it } from "vitest";
import type { Seat } from "../../match/seats";
import type { DeductionAction } from "../2-mystery-faces/deduction";
import { askAndDone, fresh, makeRng, picked, play } from "./helpers.testkit";
import { animalQuizCore as core, metadata, ROSTER } from "./index";

const FOX = 0;
const OWL = 19;
const FLY = 5;
const MAMMAL = 0;

describe("97 animal quiz: setup", () => {
  it("describes the core on the shared deduction engine and its catalog entry", () => {
    expect(core.id).toBe("97-animal-quiz");
    expect(core.kind).toBe("turn");
    expect(core.passDevice).toBe(true);
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(metadata).toEqual({
      id: 97,
      slug: "animal-quiz",
      name: "Animal Quiz",
      arch: "OT",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("deals a shuffled layout of all 24 animals, the same for the same seed", () => {
    const a = fresh("p1", 3);
    expect([...a.layout].sort((x, y) => x - y)).toEqual(ROSTER.map((r) => r.id));
    expect(fresh("p1", 3).layout).toEqual(a.layout);
    expect(fresh("p1", 4).layout).not.toEqual(a.layout);
    expect(a.phase).toBe("pick");
    expect(core.outcome(a)).toBeNull();
  });
});

describe("97 animal quiz: picking", () => {
  it("lets the first seat pick, then the second, then the first seat asks", () => {
    const one = play(fresh("p2"), "p2", { kind: "pick", face: FOX });
    expect(one.phase).toBe("pick");
    expect(core.actor(one)).toBe("p1");
    const two = play(one, "p1", { kind: "pick", face: OWL });
    expect(two.phase).toBe("ask");
    expect(core.actor(two)).toBe("p2");
    expect(two.secrets).toEqual({ p1: OWL, p2: FOX });
  });

  it("refuses a pick out of turn, a second pick and any pick once the picks are done", () => {
    const start = fresh("p1");
    expect(core.isLegal(start, "p2", { kind: "pick", face: 3 })).toBe(false);
    const one = play(start, "p1", { kind: "pick", face: 3 });
    expect(core.isLegal(one, "p1", { kind: "pick", face: 4 })).toBe(false);
    expect(core.isLegal(picked(1, 2), "p1", { kind: "pick", face: 4 })).toBe(false);
  });

  it("refuses asking or guessing before both have picked", () => {
    const start = fresh("p1");
    expect(core.isLegal(start, "p1", { kind: "ask", question: 0 })).toBe(false);
    expect(core.isLegal(start, "p1", { kind: "guess", face: 0 })).toBe(false);
  });
});

describe("97 animal quiz: asking, done and guessing", () => {
  it("shows the answer first and passes the turn only on done", () => {
    const asked = play(picked(FOX, OWL, "p1"), "p1", { kind: "ask", question: FLY });
    expect(asked.asked.p1).toEqual([{ question: FLY, answer: true }]);
    expect(asked.phase).toBe("answered");
    expect(core.actor(asked)).toBe("p1");
    expect(core.legalActions?.(asked, "p1")).toEqual([{ kind: "done" }]);
    const passed = play(asked, "p1", { kind: "done" });
    expect(passed.phase).toBe("ask");
    expect(core.actor(passed)).toBe("p2");
    // p2 asks about the fox: foxes cannot fly.
    const reply = play(passed, "p2", { kind: "ask", question: FLY });
    expect(reply.asked.p2).toEqual([{ question: FLY, answer: false }]);
  });

  it("refuses everything but done while the answer is on screen", () => {
    const asked = play(picked(FOX, OWL), "p1", { kind: "ask", question: FLY });
    expect(core.isLegal(asked, "p1", { kind: "ask", question: 1 })).toBe(false);
    expect(core.isLegal(asked, "p1", { kind: "guess", face: OWL })).toBe(false);
    expect(core.isLegal(asked, "p2", { kind: "done" })).toBe(false);
    expect(core.isLegal(picked(FOX, OWL), "p1", { kind: "done" })).toBe(false);
  });

  it("asks each question only once per seat", () => {
    const state = askAndDone(picked(FOX, OWL), MAMMAL);
    expect(core.isLegal(state, "p1", { kind: "ask", question: MAMMAL })).toBe(false);
    const back = askAndDone(state, 3);
    expect(core.isLegal(back, "p1", { kind: "ask", question: MAMMAL })).toBe(false);
    expect(core.isLegal(back, "p1", { kind: "ask", question: 6 })).toBe(true);
    expect(core.legalActions?.(back, "p1").filter((a) => a.kind === "ask")).toHaveLength(17);
  });

  it("wins the round with a right guess", () => {
    const won = play(picked(FOX, OWL, "p1"), "p1", { kind: "guess", face: OWL });
    expect(won.phase).toBe("over");
    expect(won.winner).toBe("p1");
    expect(won.guess).toEqual({ seat: "p1", face: OWL });
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.legalActions?.(won, "p1")).toEqual([]);
  });

  it("loses the round with a wrong guess, for either seat", () => {
    const state = picked(FOX, OWL, "p1");
    expect(core.outcome(play(state, "p1", { kind: "guess", face: 7 }))).toEqual({ winner: "p2" });
    const second = askAndDone(state, 0);
    expect(play(second, "p2", { kind: "guess", face: 7 }).winner).toBe("p1");
    expect(play(second, "p2", { kind: "guess", face: FOX }).winner).toBe("p2");
  });

  it("has no draw: a round is open or has a winner", () => {
    const state = picked(FOX, OWL);
    expect(core.outcome(state)).toBeNull();
    const over = play(state, "p1", { kind: "guess", face: 2 });
    expect(["p1", "p2"]).toContain(core.outcome(over)?.winner);
  });
});

describe("97 animal quiz: illegal input", () => {
  const state = picked(FOX, OWL);

  it("refuses actions from the wrong seat or after the round", () => {
    expect(core.isLegal(state, "p2", { kind: "ask", question: 0 })).toBe(false);
    const over = play(state, "p1", { kind: "guess", face: OWL });
    for (const seat of ["p1", "p2"] as Seat[]) {
      expect(core.isLegal(over, seat, { kind: "ask", question: 0 })).toBe(false);
      expect(core.isLegal(over, seat, { kind: "guess", face: 0 })).toBe(false);
    }
  });

  it("refuses malformed ids and shapes without throwing", () => {
    const bad = [
      {},
      { kind: "ask" },
      { kind: "ask", question: -1 },
      { kind: "ask", question: 18 },
      { kind: "ask", question: 1.5 },
      { kind: "ask", question: "1" },
      { kind: "guess", face: 24 },
      { kind: "guess", face: -1 },
      { kind: "guess", face: Number.NaN },
      { kind: "pick", face: 0 },
      { kind: "fold" },
    ] as unknown as DeductionAction[];
    for (const action of bad) expect(core.isLegal(state, "p1", action)).toBe(false);
    const picking = fresh("p1");
    expect(core.isLegal(picking, "p1", { kind: "pick", face: 24 })).toBe(false);
    expect(core.isLegal(picking, "p1", { kind: "pick", face: -2 })).toBe(false);
    expect(core.isLegal(picking, "p1", { kind: "ask", question: 0 })).toBe(false);
  });

  it("throws a descriptive error when apply gets an illegal action", () => {
    expect(() => play(state, "p1", { kind: "ask", question: 99 })).toThrow(/deduction/);
    expect(() => play(fresh(), "p2", { kind: "pick", face: 1 })).toThrow(/not this seat's turn/);
  });

  it("does not change the state it is given", () => {
    const before = JSON.stringify(state);
    play(state, "p1", { kind: "ask", question: 4 });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("97 animal quiz: what a seat can see", () => {
  it("shows a seat only its own animal and never the rival's before the end", () => {
    const state = picked(FOX, OWL, "p1");
    const first = core.view(state, "p1");
    const second = core.view(state, "p2");
    expect(first.secret).toBe(FOX);
    expect(second.secret).toBe(OWL);
    expect(first.reveal).toBeNull();
    expect(second.reveal).toBeNull();
    // The same game with a different rival animal gives this seat exactly the same view.
    expect(core.view(picked(FOX, 9, "p1"), "p1")).toEqual(first);
    expect(core.view(picked(2, OWL, "p1"), "p2")).toEqual(second);
  });

  it("tracks the candidates from the seat's own answers and mirrors the rival's questions", () => {
    const state = play(picked(FOX, OWL, "p1"), "p1", { kind: "ask", question: FLY });
    const view = core.view(state, "p1");
    expect(view.asked).toEqual([{ question: FLY, answer: true }]);
    expect(view.candidates.every((id) => ROSTER[id]?.answers[FLY])).toBe(true);
    expect(view.candidates).toContain(OWL);
    expect(core.view(state, "p2").askedOfMe).toEqual([{ question: FLY, answer: true }]);
    expect(core.view(state, "p2").candidates).toHaveLength(24);
    expect(view.phase).toBe("answered");
    expect(view.layout).toEqual(state.layout);
  });

  it("flags whether the rival has picked, and reveals both animals once the round is over", () => {
    const one = play(fresh("p1"), "p1", { kind: "pick", face: 4 });
    expect(core.view(one, "p1").rivalPicked).toBe(false);
    expect(core.view(one, "p2").rivalPicked).toBe(true);
    expect(core.view(one, "p2").secret).toBeNull();
    const over = play(picked(FOX, OWL), "p1", { kind: "guess", face: 1 });
    expect(core.view(over, "p1").reveal).toEqual({ p1: FOX, p2: OWL });
    expect(core.view(over, "p1").winner).toBe("p2");
  });
});

describe("97 animal quiz: whole rounds", () => {
  it("lists legal actions per phase", () => {
    expect(core.legalActions?.(fresh(), "p1")).toHaveLength(24);
    expect(core.legalActions?.(fresh(), "p2")).toEqual([]);
    expect(core.legalActions?.(picked(1, 2), "p1")).toHaveLength(18 + 24);
  });

  it("scores a round 1 to 0 for the winner", () => {
    const over = play(picked(FOX, OWL), "p1", { kind: "guess", face: OWL });
    expect(core.score?.(over)).toEqual({ p1: 1, p2: 0 });
  });

  it("plays random legal rounds to the end, the same way for the same seed", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      let state = fresh(seed % 2 ? "p1" : "p2", seed);
      const picker = makeRng(seed);
      for (let step = 0; step < 300 && core.outcome(state) === null; step += 1) {
        const seat = core.actor(state) as Seat;
        const action = picker.pick(core.legalActions?.(state, seat) ?? []);
        expect(core.isLegal(state, seat, action)).toBe(true);
        state = play(state, seat, action);
      }
      expect(core.outcome(state)).not.toBeNull();
    }
  });
});
