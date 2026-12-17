import { describe, expect, it } from "vitest";
import {
  countdownDigit,
  createMatch,
  createMatchConfig,
  DEFAULT_MATCH_CONFIG,
  firstSeatOf,
  leader,
  pointsOf,
  reduceMatch,
  roundsForPoints,
} from "./controller";
import type { MatchEvent, MatchState } from "./types";

const run = (state: MatchState, ...events: MatchEvent[]): MatchState =>
  events.reduce(reduceMatch, state);

const ticks = (state: MatchState, count: number): MatchState => {
  let next = state;
  for (let i = 0; i < count; i += 1) next = reduceMatch(next, { type: "tick" });
  return next;
};

const config = { pointsToWin: 2, countdownTicks: 3, roundEndTicks: 2 };
const fresh = (): MatchState => createMatch(config, "friend");
const playing = (): MatchState => ticks(run(fresh(), { type: "start" }), 3);

describe("match config", () => {
  it("fills defaults and derives the round cap from the points to win", () => {
    expect(createMatchConfig()).toEqual(DEFAULT_MATCH_CONFIG);
    expect(createMatchConfig({ pointsToWin: 5 }).maxRounds).toBe(roundsForPoints(5));
    expect(createMatchConfig({ pointsToWin: 5, maxRounds: 3 }).maxRounds).toBe(3);
  });

  it("rejects values that cannot make a match, naming the field", () => {
    expect(() => createMatchConfig({ pointsToWin: 0 })).toThrow("pointsToWin");
    expect(() => createMatchConfig({ countdownTicks: 1.5 })).toThrow("countdownTicks");
    expect(() => createMatchConfig({ maxRounds: -1 })).toThrow("maxRounds");
  });

  it("needs a bot level for a bot match", () => {
    expect(() => createMatch({}, "bot")).toThrow("bot level");
    expect(createMatch({}, "bot", 2).level).toBe(2);
    expect(createMatch({}, "friend", 3).level).toBeNull();
  });
});

describe("state machine", () => {
  it("walks setup, countdown, playing, round-end, match-end", () => {
    let state = fresh();
    expect(state.phase).toBe("setup");
    state = run(state, { type: "start" });
    expect(state.phase).toBe("countdown");
    expect(state.countdown).toBe(3);
    state = ticks(state, 2);
    expect(state.phase).toBe("countdown");
    state = ticks(state, 1);
    expect(state.phase).toBe("playing");
    state = run(state, { type: "round-over", outcome: { winner: "p1" } });
    expect(state.phase).toBe("round-end");
    expect(state.scores).toEqual({ p1: 1, p2: 0 });
    expect(state.final).toBe(false);
    state = ticks(state, 2);
    expect(state.phase).toBe("countdown");
    expect(state.round).toBe(2);
    state = ticks(state, 3);
    state = run(state, { type: "round-over", outcome: { winner: "p1" } });
    expect(state.final).toBe(true);
    state = ticks(state, 2);
    expect(state.phase).toBe("match-end");
    expect(state.winner).toBe("p1");
  });

  it("counts playing steps and the countdown digit", () => {
    const counting = run(fresh(), { type: "start" });
    expect(countdownDigit(counting)).toBe(1);
    expect(countdownDigit(createMatch({}, "friend"))).toBe(0);
    expect(ticks(playing(), 5).playTicks).toBe(5);
  });

  it("alternates the seat that moves first, round by round", () => {
    expect(firstSeatOf("p1", 1)).toBe("p1");
    expect(firstSeatOf("p1", 2)).toBe("p2");
    expect(firstSeatOf("p2", 1)).toBe("p2");
    const second = ticks(run(playing(), { type: "round-over", outcome: { winner: "p2" } }), 2);
    expect(second.firstSeat).toBe("p2");
  });

  it("stops at the round cap and the leader wins on points", () => {
    let state = createMatch(
      { pointsToWin: 5, maxRounds: 2, countdownTicks: 1, roundEndTicks: 1 },
      "friend",
    );
    state = ticks(run(state, { type: "start" }), 1);
    state = ticks(run(state, { type: "round-over", outcome: { winner: "p2" } }), 1);
    state = ticks(state, 1);
    state = run(state, { type: "round-over", outcome: { winner: "draw" } });
    expect(state.final).toBe(true);
    state = ticks(state, 1);
    expect(state.phase).toBe("match-end");
    expect(state.winner).toBe("p2");
  });

  it("calls an equal score a draw", () => {
    expect(leader({ p1: 2, p2: 2 })).toBe("draw");
    expect(leader({ p1: 0, p2: 1 })).toBe("p2");
  });

  it("takes custom points from the outcome", () => {
    expect(pointsOf({ winner: "p1" })).toEqual({ p1: 1, p2: 0 });
    expect(pointsOf({ winner: "draw" })).toEqual({ p1: 0, p2: 0 });
    expect(pointsOf({ winner: "p2", points: { p2: 3 } })).toEqual({ p1: 0, p2: 3 });
    const state = run(playing(), {
      type: "round-over",
      outcome: { winner: "p1", points: { p1: 2 } },
    });
    expect(state.final).toBe(true);
  });

  it("does not change its input", () => {
    const before = playing();
    const frozen = JSON.stringify(before);
    reduceMatch(before, { type: "tick" });
    reduceMatch(before, { type: "round-over", outcome: { winner: "p1" } });
    expect(JSON.stringify(before)).toBe(frozen);
  });

  it("rejects events that make no sense in the phase, naming it", () => {
    expect(() => run(fresh(), { type: "round-over", outcome: { winner: "p1" } })).toThrow(
      'phase "setup"',
    );
    expect(() => run(playing(), { type: "start" })).toThrow('phase "playing"');
    expect(() => run(playing(), { type: "rematch" })).toThrow('phase "playing"');
  });

  it("freezes while paused", () => {
    const paused = run(run(fresh(), { type: "start" }), { type: "pause" });
    expect(ticks(paused, 10)).toEqual(paused);
    expect(ticks(run(paused, { type: "resume" }), 3).phase).toBe("playing");
  });
});

const finished = (): MatchState => {
  let state = playing();
  state = ticks(run(state, { type: "round-over", outcome: { winner: "p2" } }), 2);
  state = ticks(state, 3);
  state = run(state, { type: "round-over", outcome: { winner: "p2" } });
  return ticks(state, 2);
};

describe("rematch and quit", () => {
  it("resets scores, counts the match and swaps who starts", () => {
    const over = finished();
    expect(over.phase).toBe("match-end");
    expect(over.winner).toBe("p2");
    const again = run(over, { type: "rematch" });
    expect(again.phase).toBe("countdown");
    expect(again.round).toBe(1);
    expect(again.scores).toEqual({ p1: 0, p2: 0 });
    expect(again.matches).toBe(1);
    expect(again.startSeat).toBe("p2");
    expect(again.firstSeat).toBe("p2");
    expect(again.winner).toBeNull();
    expect(again.final).toBe(false);
  });

  it("goes back to setup on quit and keeps the rematch count", () => {
    const quit = run(run(finished(), { type: "rematch" }), { type: "quit" });
    expect(quit.phase).toBe("setup");
    expect(quit.matches).toBe(1);
    expect(quit.scores).toEqual({ p1: 0, p2: 0 });
  });
});
