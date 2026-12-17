import { describe, expect, it } from "vitest";
import {
  advanceRound,
  armRound,
  DEFAULT_REACTION_CONFIG,
  falseStarters,
  idleRound,
  pressRound,
  type ReactionConfig,
  timeToCue,
} from "./round";

const lockout: ReactionConfig = { falseStart: { kind: "lockout", duration: 30 } };

describe("reaction round", () => {
  it("waits, shows the cue on time and stays cued", () => {
    const round = armRound(100, 50);
    expect(round.phase).toBe("waiting");
    expect(advanceRound(round, 149).phase).toBe("waiting");
    expect(advanceRound(round, 150).phase).toBe("cued");
    expect(advanceRound(advanceRound(round, 150), 9999).phase).toBe("cued");
    expect(advanceRound(idleRound(), 5).phase).toBe("idle");
  });

  it("rejects a negative delay", () => {
    expect(() => armRound(0, -1)).toThrow("delay");
  });

  it("the first press after the cue wins with its reaction time", () => {
    const hit = pressRound(armRound(0, 50), "p2", 68);
    expect(hit.kind).toBe("hit");
    expect(hit.round).toMatchObject({
      phase: "decided",
      winner: "p2",
      verdict: "reaction",
      reaction: { p1: null, p2: 18 },
    });
    // The loser pressing afterwards changes nothing.
    const late = pressRound(hit.round, "p1", 70);
    expect(late.kind).toBe("ignored");
    expect(late.round.winner).toBe("p2");
  });

  it("a press exactly on the cue counts as a hit", () => {
    const hit = pressRound(armRound(0, 50), "p1", 50);
    expect(hit.round.reaction.p1).toBe(0);
  });

  it("a press before the cue is a false start and the other seat wins", () => {
    const early = pressRound(armRound(0, 50), "p1", 20);
    expect(early.kind).toBe("false-start");
    expect(early.round).toMatchObject({ phase: "decided", winner: "p2", verdict: "false-start" });
    expect(falseStarters(early.round)).toEqual(["p1"]);
  });

  it("both seats starting early voids the round", () => {
    const first = pressRound(armRound(0, 50), "p1", 10);
    // Under forfeit the round is already decided; build a waiting round with a p2 false start.
    expect(first.round.phase).toBe("decided");
    const rival = pressRound({ ...armRound(0, 50), falseStarts: { p1: 0, p2: 1 } }, "p1", 12);
    expect(rival.round).toMatchObject({ phase: "decided", winner: null, verdict: "void" });
    expect(falseStarters(rival.round)).toEqual(["p1", "p2"]);
  });

  it("the lockout rule keeps the round going", () => {
    const early = pressRound(armRound(0, 50), "p1", 10, lockout);
    expect(early.kind).toBe("false-start");
    expect(early.round.phase).toBe("waiting");
    expect(early.round.lockedUntil.p1).toBe(40);
    // Locked out: pressing again does nothing, even after the cue.
    expect(pressRound(early.round, "p1", 30, lockout).kind).toBe("ignored");
    expect(pressRound(early.round, "p1", 45, lockout).kind).toBe("false-start");
    // The other seat can still win.
    expect(pressRound(early.round, "p2", 55, lockout).round.winner).toBe("p2");
  });

  it("a locked-out seat cannot answer a cue that shows before the lockout ends", () => {
    const early = pressRound(armRound(0, 20), "p1", 10, lockout);
    expect(pressRound(early.round, "p1", 25, lockout).kind).toBe("ignored");
    expect(pressRound(early.round, "p1", 41, lockout).kind).toBe("hit");
  });

  it("ignores presses on an idle or decided round", () => {
    expect(pressRound(idleRound(), "p1", 5).kind).toBe("ignored");
    const done = pressRound(armRound(0, 1), "p1", 5).round;
    expect(pressRound(done, "p2", 6).kind).toBe("ignored");
  });

  it("voids a round nobody answers", () => {
    const config: ReactionConfig = { ...DEFAULT_REACTION_CONFIG, cueTimeout: 100 };
    const round = armRound(0, 50);
    expect(advanceRound(round, 149, config).phase).toBe("cued");
    expect(advanceRound(round, 150, config)).toMatchObject({
      phase: "decided",
      winner: null,
      verdict: "void",
    });
    // A press after the timeout meets an already-void round.
    expect(pressRound(round, "p1", 400, config).kind).toBe("ignored");
  });

  it("reports the time left before the cue", () => {
    const round = armRound(10, 40);
    expect(timeToCue(round, 30)).toBe(20);
    expect(timeToCue(round, 80)).toBe(0);
    expect(timeToCue(advanceRound(round, 60), 61)).toBe(0);
    expect(falseStarters(idleRound())).toEqual([]);
  });
});
