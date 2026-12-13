import { describe, expect, it } from "vitest";
import {
  type ClockState,
  clockSetting,
  controlFor,
  createClock,
  customSplitTimeControl,
  flaggedColor,
  isSplitControl,
  pauseClock,
  pgnTimeTags,
  pressClock,
  readClock,
  readTimeSetting,
  remainingMs,
  sameTimeSetting,
  settingFor,
  splitTimeControl,
  startClock,
  switchClock,
  timeControl,
  timeControlKey,
  withTimeControlTag,
} from "../src/clock";
import { BLACK, WHITE } from "../src/types";

const P1 = timeControl(10, 2);
const P2 = timeControl(3, 5);
const SPLIT = { white: P1, black: P2 };

describe("per-side time controls", () => {
  it("starts each side on its own base time", () => {
    const clock = createClock(SPLIT);
    expect(clock.remaining).toEqual([600_000, 180_000]);
    expect(clock.control).toEqual(P1);
    expect(clock.blackControl).toEqual(P2);
    expect(controlFor(clock, WHITE)).toEqual(P1);
    expect(controlFor(clock, BLACK)).toEqual(P2);
  });

  it("keeps the single-control shape for a shared control (no blackControl key)", () => {
    const clock = createClock(P1);
    expect(clock).toEqual({
      control: P1,
      remaining: [600_000, 600_000],
      turn: WHITE,
      since: null,
      flagged: null,
    });
    expect("blackControl" in clock).toBe(false);
    expect(createClock(SPLIT.white).control).toBe(P1);
    expect("blackControl" in createClock({ white: P1, black: P1 })).toBe(false);
    expect(createClock(null).control).toBeNull();
  });

  it("applies each side's own increment when it presses the clock", () => {
    let clock = startClock(SPLIT, WHITE, 0);
    clock = pressClock(clock, 10_000);
    expect(clock.remaining).toEqual([600_000 - 10_000 + 2000, 180_000]);
    expect(clock.turn).toBe(BLACK);
    clock = pressClock(clock, 14_000);
    expect(clock.remaining).toEqual([592_000, 180_000 - 4000 + 5000]);
    expect(clock.turn).toBe(WHITE);
  });

  it("charges the running side only and reads remaining time per side", () => {
    const clock = startClock(SPLIT, BLACK, 1000);
    expect(remainingMs(clock, BLACK, 4000)).toBe(177_000);
    expect(remainingMs(clock, WHITE, 4000)).toBe(600_000);
  });

  it("flags the side that runs out, using that side's own base", () => {
    const clock = startClock(SPLIT, BLACK, 0);
    expect(flaggedColor(clock, 179_999)).toBeNull();
    expect(flaggedColor(clock, 180_000)).toBe(BLACK);
    const paused = pauseClock(clock, 200_000);
    expect(paused.flagged).toBe(BLACK);
    expect(remainingMs(paused, BLACK, 999_999)).toBe(0);
    const white = startClock(SPLIT, WHITE, 0);
    expect(flaggedColor(white, 180_000)).toBeNull();
    expect(flaggedColor(white, 600_000)).toBe(WHITE);
  });

  it("does not add an increment when switching turns without a move", () => {
    const clock = switchClock(startClock(SPLIT, WHITE, 0), BLACK, 5000);
    expect(clock.remaining).toEqual([595_000, 180_000]);
  });

  it("round trips a split clock through JSON and readClock", () => {
    const clock = pressClock(startClock(SPLIT, WHITE, 0), 7000);
    const back = readClock(JSON.parse(JSON.stringify(clock)));
    expect(back).toEqual({ ...clock, since: null });
    expect(back && controlFor(back, BLACK)).toEqual(P2);
  });

  it("rejects a corrupt blackControl", () => {
    const stored = JSON.parse(JSON.stringify(createClock(SPLIT)));
    stored.blackControl = { baseMs: "x", incMs: 0 };
    expect(readClock(stored)).toBeNull();
  });

  it("still reads clocks saved before split controls existed", () => {
    const old = {
      control: { baseMs: 300_000, incMs: 2000 },
      remaining: [250_000, 270_000],
      turn: 1,
      since: null,
      flagged: null,
    };
    const clock = readClock(old);
    expect(clock).toEqual(old);
    expect(clock && controlFor(clock, BLACK)).toEqual(old.control);
    const pressed = clock && pressClock({ ...(clock as ClockState), since: 0 }, 1000);
    expect(pressed?.remaining).toEqual([250_000, 270_000 - 1000 + 2000]);
  });

  it("describes settings: key, equality, reconstruction, normalisation", () => {
    expect(timeControlKey(SPLIT)).toBe("10+2/3+5");
    expect(timeControlKey(P1)).toBe("10+2");
    expect(timeControlKey(null)).toBe("none");
    expect(clockSetting(createClock(SPLIT))).toEqual(SPLIT);
    expect(clockSetting(createClock(P1))).toEqual(P1);
    expect(clockSetting(createClock(null))).toBeNull();
    expect(splitTimeControl(P1, P1)).toBe(P1);
    expect(splitTimeControl(P1, P2)).toEqual(SPLIT);
    expect(isSplitControl(SPLIT)).toBe(true);
    expect(isSplitControl(P1)).toBe(false);
    expect(isSplitControl(null)).toBe(false);
    expect(settingFor(SPLIT, BLACK)).toEqual(P2);
    expect(settingFor(P1, BLACK)).toEqual(P1);
    expect(sameTimeSetting(SPLIT, { white: P1, black: P2 })).toBe(true);
    expect(sameTimeSetting(SPLIT, P1)).toBe(false);
    expect(sameTimeSetting(P1, { white: P1, black: P1 })).toBe(true);
    expect(sameTimeSetting(null, null)).toBe(true);
    expect(sameTimeSetting(null, P1)).toBe(false);
  });

  it("clamps custom split values like the single custom control", () => {
    expect(customSplitTimeControl(10, 2, 3, 5)).toEqual(SPLIT);
    expect(customSplitTimeControl(0, 99, 500, -1)).toEqual({
      white: timeControl(1, 60),
      black: timeControl(180, 0),
    });
    expect(customSplitTimeControl(5, 0, 5, 0)).toEqual(timeControl(5, 0));
  });

  it("reads stored settings of every shape", () => {
    expect(readTimeSetting(JSON.parse(JSON.stringify(SPLIT)))).toEqual(SPLIT);
    expect(readTimeSetting({ baseMs: 60_000, incMs: 0 })).toEqual(timeControl(1, 0));
    expect(readTimeSetting({ white: P1, black: P1 })).toEqual(P1);
    expect(readTimeSetting({ white: P1 })).toBeNull();
    expect(readTimeSetting(null)).toBeNull();
    expect(readTimeSetting("10+0")).toBeNull();
  });

  it("writes PGN tags for both sides", () => {
    expect(pgnTimeTags(SPLIT)).toEqual({
      TimeControl: "?",
      WhiteTimeControl: "600+2",
      BlackTimeControl: "180+5",
    });
    expect(pgnTimeTags(P1)).toEqual({ TimeControl: "600+2" });
    expect(pgnTimeTags(null)).toEqual({ TimeControl: "-" });
    const pgn = withTimeControlTag('[Event "x"]\n[Result "*"]\n\n*\n', SPLIT);
    expect(pgn).toContain('[WhiteTimeControl "600+2"]');
    expect(pgn).toContain('[BlackTimeControl "180+5"]');
  });
});
