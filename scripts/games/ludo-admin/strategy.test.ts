import { describe, expect, test } from "bun:test";
import { legalMovesForSeat, toEngineState } from "./board";
import { chooseToken, parseStrategy } from "./strategy";
import { matchState, token } from "./test-helpers";

function engineFor(
  roll: number,
  redTokens: ReturnType<typeof token>[],
  greenTokens = [token(0, -1)],
) {
  const state = matchState({
    phase: "awaiting_move",
    current_roll: roll,
    players: [
      { seat: 0, subject: "uid-a", color: "red", tokens: redTokens, capture_count: 0 },
      { seat: 1, subject: "uid-b", color: "green", tokens: greenTokens, capture_count: 0 },
    ],
  });
  const engine = toEngineState(state);
  return { engine, legal: legalMovesForSeat(engine, 0) };
}

describe("strategy selection", () => {
  test("first picks the lowest legal token id", () => {
    const { engine, legal } = engineFor(3, [token(0, 4), token(1, 9), token(2, -1), token(3, -1)]);
    expect(chooseToken("first", engine, legal, () => 0.99)).toBe(0);
  });

  test("random is driven by the injected rng", () => {
    const { engine, legal } = engineFor(3, [token(0, 4), token(1, 9), token(2, 20), token(3, -1)]);
    expect(legal).toEqual([0, 1, 2]);
    expect(chooseToken("random", engine, legal, () => 0)).toBe(0);
    expect(chooseToken("random", engine, legal, () => 0.5)).toBe(1);
    expect(chooseToken("random", engine, legal, () => 0.999)).toBe(2);
  });

  test("aggressive prefers a capture over a head start", () => {
    // Green token at path 14 sits on absolute cell 27 (not safe). Red token 1 at path 24 + 3 = 27 captures it.
    const { engine, legal } = engineFor(
      3,
      [token(0, 40), token(1, 24), token(2, -1), token(3, -1)],
      [token(0, 14)],
    );
    expect(legal).toEqual([0, 1]);
    expect(chooseToken("aggressive", engine, legal, () => 0)).toBe(1);
  });

  test("aggressive leaves the yard on a 6 when nothing better exists", () => {
    const { engine, legal } = engineFor(6, [token(0, 3), token(1, -1), token(2, -1), token(3, -1)]);
    expect(chooseToken("aggressive", engine, legal, () => 0)).toBe(1);
  });

  test("idle never moves and unknown names are rejected", () => {
    const { engine, legal } = engineFor(6, [
      token(0, -1),
      token(1, -1),
      token(2, -1),
      token(3, -1),
    ]);
    expect(() => chooseToken("idle", engine, legal, () => 0)).toThrow();
    expect(parseStrategy("random")).toBe("random");
    expect(() => parseStrategy("clever")).toThrow("Unknown strategy");
  });
});
