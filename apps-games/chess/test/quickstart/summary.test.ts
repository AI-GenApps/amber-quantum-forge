import { timeControl } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import type { LastGameConfig } from "../../src/save/config-types";
import { configSubtitle, gameSummary, moveNumberOf } from "../../src/screens/quickstart/summary";
import { gameFrom } from "../helpers/games";

const ai = (overrides: Partial<LastGameConfig> = {}): LastGameConfig => ({
  mode: "ai",
  opponent: "ravi",
  side: "white",
  time: timeControl(5, 0),
  ...overrides,
});

describe("Quick Play subtitle", () => {
  it("names the bot, its strength and the clock", () => {
    expect(configSubtitle(ai())).toBe("vs Ravi (1350) · 5 min");
    expect(configSubtitle(ai({ opponent: "pip", time: null }))).toBe("vs Pip (600) · No clock");
    expect(configSubtitle(ai({ opponent: "cordelia", time: timeControl(10, 5) }))).toBe(
      "vs Cordelia (2000) · 10+5",
    );
  });

  it("names Pass and Play with both clocks and a special start", () => {
    const split = { white: timeControl(10, 2), black: timeControl(3, 5) };
    const pass = (extra: object, time: LastGameConfig["time"]): LastGameConfig => ({
      mode: "pass",
      opponent: null,
      side: "white",
      time,
      pass: { names: ["Asha", "Ben"], flipAfterTurn: true, startMode: "standard", ...extra },
    });
    expect(configSubtitle(pass({ startMode: "chess960", chess960Id: "random" }, split))).toBe(
      "Pass and Play · 10+2 / 3+5 · Chess960",
    );
    expect(configSubtitle(pass({}, timeControl(10, 0)))).toBe("Pass and Play · 10 min");
    expect(configSubtitle(pass({ startMode: "handicap" }, null))).toBe(
      "Pass and Play · No clock · Balance Game",
    );
  });
});

describe("Continue summary", () => {
  it("shows the bot, the move and the clock of a game vs the computer", () => {
    const moves = Array.from({ length: 27 }, () => "Nf3");
    const game = gameFrom("startpos", {
      mode: "ai",
      opponent: "ravi",
      moves,
      timeSetting: timeControl(5, 0),
    });
    expect(moveNumberOf(game)).toBe(14);
    expect(gameSummary(game)).toBe("vs Ravi (1350) · move 14 · 5+0");
  });

  it("shows the names of a Pass and Play game without a clock", () => {
    const game = gameFrom("startpos", {
      playerNames: ["Asha", "Ben"],
      moves: Array.from({ length: 16 }, () => "Nf3"),
    });
    expect(gameSummary(game)).toBe("Asha vs Ben · move 9");
  });

  it("starts at move 1 and shows split clocks", () => {
    const game = gameFrom("startpos", {
      playerNames: ["Asha", "Ben"],
      timeSetting: { white: timeControl(10, 2), black: timeControl(3, 5) },
    });
    expect(gameSummary(game)).toBe("Asha vs Ben · move 1 · 10+2 / 3+5");
  });
});
