import { describe, expect, it } from "vitest";
import {
  type ClockState,
  canDeliverMate,
  createClock,
  customTimeControl,
  flaggedColor,
  flagResult,
  formatClock,
  isPresetControl,
  isRunning,
  pauseClock,
  pgnTimeControl,
  pressClock,
  readClock,
  remainingMs,
  resumeClock,
  sameTimeControl,
  spokenClock,
  startClock,
  switchClock,
  TIME_PRESETS,
  timeControl,
  timeControlKey,
  withPgnTags,
  withTimeControlTag,
} from "../src/clock";
import { createGame } from "../src/game";
import { exportPgn, importPgn } from "../src/pgn";
import { BLACK, WHITE } from "../src/types";
import { mustParse } from "./helpers/positions";

const TEN = timeControl(10, 0);
const BLITZ = timeControl(3, 2);

describe("time controls", () => {
  it("offers the six presets in order", () => {
    expect(TIME_PRESETS.map(timeControlKey)).toEqual(["1+0", "2+1", "3+2", "5+0", "10+0", "15+10"]);
  });

  it("converts minutes and increment seconds to milliseconds", () => {
    expect(timeControl(15, 10)).toEqual({ baseMs: 900_000, incMs: 10_000 });
  });

  it("clamps custom values to 1-180 minutes and 0-60 seconds", () => {
    expect(customTimeControl(0, -4)).toEqual(timeControl(1, 0));
    expect(customTimeControl(500, 99)).toEqual(timeControl(180, 60));
    expect(customTimeControl(7.4, 3.6)).toEqual(timeControl(7, 4));
    expect(customTimeControl(Number.NaN, Number.NaN)).toEqual(timeControl(1, 0));
  });

  it("compares and classifies controls", () => {
    expect(sameTimeControl(null, null)).toBe(true);
    expect(sameTimeControl(null, TEN)).toBe(false);
    expect(sameTimeControl(TEN, timeControl(10, 0))).toBe(true);
    expect(isPresetControl(BLITZ)).toBe(true);
    expect(isPresetControl(timeControl(7, 0))).toBe(false);
    expect(isPresetControl(null)).toBe(false);
    expect(timeControlKey(null)).toBe("none");
  });

  it("writes the PGN TimeControl value in seconds", () => {
    expect(pgnTimeControl(TEN)).toBe("600+0");
    expect(pgnTimeControl(BLITZ)).toBe("180+2");
    expect(pgnTimeControl(null)).toBe("-");
  });
});

describe("running a clock", () => {
  it("counts down only the side to move", () => {
    const clock = startClock(TEN, WHITE, 1000);
    expect(remainingMs(clock, WHITE, 1000)).toBe(600_000);
    expect(remainingMs(clock, WHITE, 31_000)).toBe(570_000);
    expect(remainingMs(clock, BLACK, 31_000)).toBe(600_000);
  });

  it("starts paused until resumed", () => {
    const clock = createClock(TEN);
    expect(isRunning(clock)).toBe(false);
    expect(remainingMs(clock, WHITE, 99_999)).toBe(600_000);
    const running = resumeClock(clock, 5000);
    expect(isRunning(running)).toBe(true);
    expect(remainingMs(running, WHITE, 6000)).toBe(599_000);
  });

  it("never reports negative or increasing time", () => {
    const clock = startClock(TEN, WHITE, 10_000);
    expect(remainingMs(clock, WHITE, 5000)).toBe(600_000);
    expect(remainingMs(clock, WHITE, 10_000_000)).toBe(0);
  });
});

describe("pressing the clock", () => {
  it("hands the clock over and charges the elapsed time", () => {
    const first = pressClock(startClock(TEN, WHITE, 0), 12_000);
    expect(first.turn).toBe(BLACK);
    expect(remainingMs(first, WHITE, 50_000)).toBe(588_000);
    expect(remainingMs(first, BLACK, 20_000)).toBe(592_000);
    const second = pressClock(first, 30_000);
    expect(second.turn).toBe(WHITE);
    expect(remainingMs(second, BLACK, 30_000)).toBe(582_000);
    expect(remainingMs(second, WHITE, 31_000)).toBe(587_000);
  });

  it("adds the increment to the player who just moved", () => {
    const pressed = pressClock(startClock(BLITZ, WHITE, 0), 5000);
    expect(remainingMs(pressed, WHITE, 5000)).toBe(180_000 - 5000 + 2000);
    expect(remainingMs(pressed, BLACK, 5000)).toBe(180_000);
  });

  it("applies the increment on every move, even an instant one", () => {
    let clock = startClock(BLITZ, WHITE, 0);
    clock = pressClock(clock, 0);
    clock = pressClock(clock, 0);
    expect(remainingMs(clock, WHITE, 0)).toBe(182_000);
    expect(remainingMs(clock, BLACK, 0)).toBe(182_000);
  });

  it("does not add the increment when the mover has already flagged", () => {
    const clock = pressClock(startClock(BLITZ, WHITE, 0), 181_000);
    expect(clock.flagged).toBe(WHITE);
    expect(remainingMs(clock, WHITE, 181_000)).toBe(0);
    expect(flaggedColor(clock, 999_999)).toBe(WHITE);
    expect(isRunning(clock)).toBe(false);
  });

  it("ignores further presses after a flag", () => {
    const flagged = pressClock(startClock(TEN, WHITE, 0), 700_000);
    const again = pressClock(flagged, 700_100);
    expect(again.turn).toBe(WHITE);
    expect(again.flagged).toBe(WHITE);
  });

  it("keeps a paused clock paused when a move lands", () => {
    const paused = pauseClock(startClock(BLITZ, WHITE, 0), 4000);
    const pressed = pressClock(paused, 90_000);
    expect(pressed.turn).toBe(BLACK);
    expect(isRunning(pressed)).toBe(false);
    expect(remainingMs(pressed, WHITE, 99_000)).toBe(180_000 - 4000 + 2000);
    expect(remainingMs(pressed, BLACK, 99_000)).toBe(180_000);
  });

  it("is a pure function and leaves its input alone", () => {
    const before = startClock(TEN, WHITE, 0);
    const copy: ClockState = JSON.parse(JSON.stringify(before));
    pressClock(before, 1000);
    pauseClock(before, 1000);
    expect(before).toEqual(copy);
  });
});

describe("pause and resume", () => {
  it("stops the running side and keeps the rest", () => {
    const paused = pauseClock(startClock(TEN, WHITE, 0), 20_000);
    expect(isRunning(paused)).toBe(false);
    expect(remainingMs(paused, WHITE, 500_000)).toBe(580_000);
  });

  it("resumes from where it stopped", () => {
    const paused = pauseClock(startClock(TEN, WHITE, 0), 20_000);
    const resumed = resumeClock(paused, 100_000);
    expect(remainingMs(resumed, WHITE, 130_000)).toBe(550_000);
  });

  it("pausing twice or resuming twice changes nothing", () => {
    const paused = pauseClock(startClock(TEN, WHITE, 0), 20_000);
    expect(pauseClock(paused, 99_000)).toEqual(paused);
    const resumed = resumeClock(paused, 30_000);
    expect(resumeClock(resumed, 50_000)).toBe(resumed);
  });

  it("can be paused at the instant of the flag", () => {
    const paused = pauseClock(startClock(TEN, WHITE, 0), 600_000);
    expect(paused.flagged).toBe(WHITE);
    expect(resumeClock(paused, 700_000)).toBe(paused);
  });

  it("moves the turn without an increment when a move is taken back", () => {
    const pressed = pressClock(startClock(BLITZ, WHITE, 0), 5000);
    const back = switchClock(pressed, WHITE, 8000);
    expect(back.turn).toBe(WHITE);
    expect(remainingMs(back, BLACK, 8000)).toBe(180_000 - 3000);
    expect(remainingMs(back, WHITE, 8000)).toBe(177_000);
  });
});

describe("flag time", () => {
  it("reports no flag while time remains", () => {
    const clock = startClock(TEN, WHITE, 0);
    expect(flaggedColor(clock, 599_999)).toBeNull();
  });

  it("flags the side to move exactly at zero", () => {
    const clock = startClock(TEN, WHITE, 0);
    expect(flaggedColor(clock, 600_000)).toBe(WHITE);
    const black = pressClock(clock, 1000);
    expect(flaggedColor(black, 1000 + 600_000)).toBe(BLACK);
    expect(flaggedColor(black, 1000 + 599_999)).toBeNull();
  });

  it("flags a paused clock only once it is stored as flagged", () => {
    const paused = pauseClock(startClock(TEN, WHITE, 0), 100_000);
    expect(flaggedColor(paused, 9_999_999)).toBeNull();
  });
});

describe("an untimed clock", () => {
  it("never runs out and has infinite time", () => {
    const clock = startClock(null, WHITE, 0);
    expect(remainingMs(clock, WHITE, 1e12)).toBe(Number.POSITIVE_INFINITY);
    expect(flaggedColor(clock, 1e12)).toBeNull();
    expect(pauseClock(clock, 5)).toBe(clock);
    expect(pressClock(clock, 5).turn).toBe(BLACK);
    expect(switchClock(clock, BLACK, 5).turn).toBe(BLACK);
    expect(formatClock(remainingMs(clock, WHITE, 0))).toBe("");
  });
});

describe("flag against insufficient mating material", () => {
  const flagFor = (fen: string, flagged: 0 | 1) => flagResult(mustParse(fen), flagged);

  it("is a win for the opponent when they have enough material", () => {
    expect(flagFor("4k3/8/8/8/8/8/4P3/4K2R w - - 0 1", BLACK)).toBe("1-0");
    expect(flagFor("4k2r/4p3/8/8/8/8/8/4K3 w - - 0 1", WHITE)).toBe("0-1");
    expect(flagFor("4k3/8/8/8/8/8/8/3QK3 w - - 0 1", BLACK)).toBe("1-0");
  });

  it("is a draw when the opponent has a bare king", () => {
    expect(flagFor("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", WHITE)).toBe("1/2-1/2");
    expect(flagFor("4k3/8/8/8/8/8/P7/R3K3 w - - 0 1", WHITE)).toBe("1/2-1/2");
  });

  it("is a draw when the opponent has a lone minor piece against a bare king", () => {
    expect(flagFor("4k3/8/8/8/8/8/8/3NK3 w - - 0 1", BLACK)).toBe("1/2-1/2");
    expect(flagFor("4k3/8/8/8/8/8/8/3BK3 w - - 0 1", BLACK)).toBe("1/2-1/2");
    expect(flagFor("3nk3/8/8/8/8/8/8/4K3 w - - 0 1", WHITE)).toBe("1/2-1/2");
  });

  it("is a draw for same coloured bishops against a bare king", () => {
    expect(flagFor("4k3/8/8/8/8/B7/8/2B1K3 w - - 0 1", BLACK)).toBe("1/2-1/2");
  });

  it("is a win for bishops on opposite colours or two knights against a bare king", () => {
    expect(flagFor("4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1", BLACK)).toBe("1-0");
    expect(flagFor("4k3/8/8/8/8/8/8/2N1K1N1 w - - 0 1", BLACK)).toBe("1-0");
  });

  it("is a win for a lone minor piece when the flagged side still has material", () => {
    expect(flagFor("4k3/4p3/8/8/8/8/8/3NK3 w - - 0 1", BLACK)).toBe("1-0");
    expect(flagFor("4k3/8/8/8/8/8/8/3NK2r w - - 0 1", BLACK)).toBe("1-0");
  });

  it("answers for the side that did not flag", () => {
    const position = mustParse("4k3/8/8/8/8/8/8/3NK3 w - - 0 1");
    expect(canDeliverMate(position, WHITE)).toBe(false);
    expect(canDeliverMate(position, BLACK)).toBe(false);
    expect(flagResult(position, WHITE)).toBe("1/2-1/2");
  });
});

describe("display", () => {
  it("formats minutes and seconds, rounding up", () => {
    expect(formatClock(600_000)).toBe("10:00");
    expect(formatClock(599_100)).toBe("10:00");
    expect(formatClock(65_000)).toBe("1:05");
    expect(formatClock(10_000)).toBe("0:10");
  });

  it("shows tenths in the last ten seconds", () => {
    expect(formatClock(9_900)).toBe("0:09.9");
    expect(formatClock(9_990)).toBe("0:09.9");
    expect(formatClock(4_250)).toBe("0:04.3");
    expect(formatClock(0)).toBe("0:00.0");
    expect(formatClock(-5)).toBe("0:00.0");
  });

  it("shows hours for long controls", () => {
    expect(formatClock(3_600_000)).toBe("1:00:00");
    expect(formatClock(10_800_000)).toBe("3:00:00");
  });

  it("speaks the time for screen readers", () => {
    expect(spokenClock(65_000)).toBe("1 min 5 s");
    expect(spokenClock(19_100)).toBe("20 s");
  });
});

describe("persistence", () => {
  it("round trips a paused clock through JSON", () => {
    const paused = pauseClock(pressClock(startClock(BLITZ, WHITE, 0), 7000), 9000);
    const back = readClock(JSON.parse(JSON.stringify(paused)));
    expect(back).toEqual(paused);
  });

  it("drops a running timestamp when reading", () => {
    const running = startClock(TEN, WHITE, 123);
    expect(readClock(JSON.parse(JSON.stringify(running)))?.since).toBeNull();
  });

  it("rejects malformed data", () => {
    const good = JSON.parse(JSON.stringify(createClock(TEN)));
    expect(readClock(good)).not.toBeNull();
    for (const bad of [
      null,
      42,
      {},
      { ...good, control: null },
      { ...good, control: { baseMs: 0.5, incMs: 0 } },
      { ...good, remaining: [1] },
      { ...good, remaining: ["a", 2] },
      { ...good, remaining: [-1, 5] },
      { ...good, turn: 2 },
      { ...good, flagged: 5 },
      { ...good, remaining: [0, 1000] },
    ]) {
      expect(readClock(bad)).toBeNull();
    }
  });

  it("keeps a stored flag with zero time", () => {
    const flagged = pauseClock(startClock(TEN, WHITE, 0), 700_000);
    expect(readClock(JSON.parse(JSON.stringify(flagged)))).toEqual(flagged);
  });
});

describe("PGN tags", () => {
  const game = () => {
    const played = createGame();
    played.play("e4");
    return played;
  };

  it("adds TimeControl after the Result tag", () => {
    const pgn = withTimeControlTag(exportPgn(game()), BLITZ);
    const lines = pgn.split("\n");
    const result = lines.findIndex((line) => line.startsWith("[Result "));
    expect(lines[result + 1]).toBe('[TimeControl "180+2"]');
  });

  it("writes a dash for an untimed game and adds a Termination tag when asked", () => {
    const pgn = withTimeControlTag(exportPgn(game()), null, "time forfeit");
    expect(pgn).toContain('[TimeControl "-"]');
    expect(pgn).toContain('[Termination "time forfeit"]');
  });

  it("stays importable and keeps the tag", () => {
    const pgn = withTimeControlTag(exportPgn(game(), { result: "1-0" }), TEN, "time forfeit");
    const imported = importPgn(pgn);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.tags.TimeControl).toBe("600+0");
      expect(imported.result).toBe("1-0");
      expect(imported.game.history()).toHaveLength(1);
    }
  });

  it("escapes tag values and tolerates a pgn without a Result tag", () => {
    expect(withPgnTags('[Event "x"]\n\n*\n', { Note: 'a"b' })).toBe(
      '[Note "a\\"b"]\n[Event "x"]\n\n*\n',
    );
  });
});
