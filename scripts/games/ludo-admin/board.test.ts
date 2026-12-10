import { describe, expect, test } from "bun:test";
import { legalMovesForSeat, renderMatch, toEngineState } from "./board";
import { matchState, token } from "./test-helpers";

describe("legal-move printing", () => {
  const state = matchState({
    phase: "awaiting_move",
    current_roll: 6,
    players: [
      {
        seat: 0,
        subject: "uid-a",
        color: "red",
        tokens: [token(0, -1), token(1, 5), token(2, 56), token(3, 57)],
        capture_count: 0,
      },
      {
        seat: 1,
        subject: "uid-b",
        color: "green",
        tokens: [token(0, 10), token(1, -1), token(2, -1), token(3, -1)],
        capture_count: 1,
      },
    ],
  });

  test("computes legal moves for the on-turn seat and hypothetically for the others", () => {
    const engine = toEngineState(state);
    // roll 6: yard token exits, track token advances, 56+6 overshoots home, finished token is skipped
    expect(legalMovesForSeat(engine, 0)).toEqual([0, 1]);
    // green with a 6: token 0 advances, yard tokens exit
    expect(legalMovesForSeat(engine, 1)).toEqual([0, 1, 2, 3]);
  });

  test("prints board, turn marker and legal moves for every seat", () => {
    const text = renderMatch(state, { controlledSubjects: new Set(["uid-b"]) });
    expect(text).toContain("match m1  env=debug  mode=classic  status=active");
    expect(text).toContain("phase=awaiting_move  roll=6");
    expect(text).toContain("current seat: 0 (red)");
    expect(text).toContain("seat 0 red subject=uid-a captures=0  <- TURN");
    expect(text).toContain("seat 1 green subject=uid-b captures=1  <- CLI-controlled");
    expect(text).toContain("legal moves: 0, 1");
    expect(text).toContain("legal moves if on turn (roll 6): 0, 1, 2, 3");
    expect(text).toContain("token 3: finished");
    expect(text).toContain("token 2: home lane 6/6 [pos 56]");
    expect(text).toContain("token 0: track cell 23 [pos 10]".replace("23", "23"));
    // red token 1 at pos 5 is drawn on the grid as R1; green token 0 at abs cell 23 as G0
    expect(text).toContain("R1");
    expect(text).toContain("G0");
  });

  test("awaiting_roll shows the roll action and no pending moves", () => {
    const text = renderMatch(matchState());
    expect(text).toContain("action: roll_dice (no roll pending)");
    expect(text).toContain("legal moves: none (no roll pending)");
  });
});
