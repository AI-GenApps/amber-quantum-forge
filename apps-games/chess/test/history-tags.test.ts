import { createGame, importPgn, timeControl } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { defaultSave } from "../src/save/defaults";
import { historyOnTime, historyTime } from "../src/screens/history-tags";
import { finishGame } from "../src/state/actions";

const today = { year: 2026, month: 12, day: 10 };

const finishWith = (
  extra: { timeControl?: ReturnType<typeof timeControl> | null; termination?: string | null },
  result: "1-0" | "0-1" | "1/2-1/2" = "0-1",
) => {
  const game = createGame();
  game.play("e4");
  return finishGame(defaultSave(), {
    game,
    result,
    opponent: null,
    playerColor: 0,
    hintsUsed: 0,
    takebacks: 0,
    today,
    ...extra,
  }).record;
};

describe("finishGame time tags", () => {
  it("writes TimeControl and Termination into the stored PGN", () => {
    const record = finishWith({ timeControl: timeControl(15, 10), termination: "time forfeit" });
    expect(record?.pgn).toContain('[TimeControl "900+10"]');
    expect(record?.pgn).toContain('[Termination "time forfeit"]');
    expect(record?.result).toBe("0-1");
    const imported = importPgn(record?.pgn ?? "");
    expect(imported.ok && imported.tags.TimeControl).toBe("900+10");
  });

  it("writes a dash when there is no clock and omits the termination", () => {
    const record = finishWith({});
    expect(record?.pgn).toContain('[TimeControl "-"]');
    expect(record?.pgn).not.toContain("Termination");
  });

  it("keeps a draw by flag as a draw", () => {
    const record = finishWith(
      { timeControl: timeControl(1, 0), termination: "time forfeit" },
      "1/2-1/2",
    );
    expect(record?.result).toBe("1/2-1/2");
    expect(record?.pgn).toContain('[Result "1/2-1/2"]');
  });
});

describe("history tag readers", () => {
  it("reads the control in minutes and the termination", () => {
    const record = finishWith({ timeControl: timeControl(3, 2), termination: "time forfeit" });
    expect(historyTime(record?.pgn ?? "")).toBe("3+2");
    expect(historyOnTime(record?.pgn ?? "")).toBe(true);
  });

  it("reports nothing for untimed or older games", () => {
    expect(historyTime(finishWith({})?.pgn ?? "")).toBeNull();
    expect(historyOnTime(finishWith({})?.pgn ?? "")).toBe(false);
    expect(historyTime('[Event "x"]\n\n*')).toBeNull();
  });
});
