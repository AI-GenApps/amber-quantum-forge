import { describe, expect, test } from "bun:test";
import {
  dicePlan,
  firstFailureLine,
  parseArgs,
  parseMatchId,
  parseRoomCode,
  parseStep,
} from "./lib";

describe("ludo-patrol helpers", () => {
  test("parseArgs reads command and flags", () => {
    const options = parseArgs(["room-match", "--max-turns", "6", "--mode", "quick", "--no-record"]);
    expect(options).toMatchObject({
      command: "room-match",
      maxTurns: 6,
      mode: "quick",
      record: false,
    });
    expect(parseArgs(["onboarding", "--device", "ABC"]).device).toBe("ABC");
    expect(parseArgs(["room-match", "--rehearse"]).rehearse).toBe(true);
  });

  test("parseArgs rejects bad input", () => {
    expect(() => parseArgs([])).toThrow("unknown command");
    expect(() => parseArgs(["onboarding", "--nope"])).toThrow("unknown option");
    expect(() => parseArgs(["room-match", "--max-turns", "0"])).toThrow("positive integer");
    expect(() => parseArgs(["room-match", "--mode"])).toThrow("needs a value");
    expect(() => parseArgs(["onboarding", "--rehearse"])).toThrow("only applies to room-match");
  });

  test("parses CLI output lines", () => {
    expect(parseRoomCode("room Q7ZK2M created (classic, 2 seats, status=waiting)")).toBe("Q7ZK2M");
    expect(parseRoomCode("invite: https://x")).toBeUndefined();
    expect(parseMatchId("room filled: match 123e4567-e89b-12d3-a456-426614174000")).toBe(
      "123e4567-e89b-12d3-a456-426614174000",
    );
    expect(parseStep("flutter: PATROL_STEP 1234 board visible match=x")).toEqual({
      ms: 1234,
      label: "board visible match=x",
    });
  });

  test("dicePlan respects the server limits and avoids three sixes in a row", () => {
    const batches = dicePlan();
    expect(batches).toHaveLength(5);
    for (const batch of batches) {
      expect(batch.length).toBeLessThanOrEqual(20);
      expect(batch.every((v) => v >= 1 && v <= 6)).toBe(true);
    }
    const flat = batches.flat();
    expect(flat.length).toBeLessThanOrEqual(100);
    for (let i = 0; i + 2 < flat.length; i++) {
      expect(flat[i] === 6 && flat[i + 1] === 6 && flat[i + 2] === 6).toBe(false);
    }
  });

  test("firstFailureLine finds the cause", () => {
    expect(firstFailureLine(["ok", "  TestFailure: stalled: no control", "x"])).toBe(
      "TestFailure: stalled: no control",
    );
    expect(firstFailureLine(["all good"])).toBeUndefined();
  });
});
