import { describe, expect, it } from "vitest";
import {
  createMatchState,
  LUDO_COLOR_ORDER,
  LUDO_OPPOSITE_CORNERS_SINCE,
  LUDO_RULESET_CLASSIC,
  LUDO_RULESET_QUICK,
  ludoColorLayoutFor,
  ludoSeatColors,
} from "./engine";
import { publicStateFor, reconstructEngineState } from "./match-view";
import type { LudoMatchRow, LudoPlayerRow } from "./store";

const BEFORE = "2026-01-01T00:00:00.000Z";
const AFTER = new Date(Date.parse(LUDO_OPPOSITE_CORNERS_SINCE) + 1000).toISOString();

function matchRow(overrides: Partial<LudoMatchRow> = {}): LudoMatchRow {
  return {
    matchId: "m1",
    environment: "debug",
    mode: "quick",
    status: "active",
    seatCount: 2,
    rulesVersion: "LUDO-2",
    currentTurnSeat: 0,
    phase: "awaiting_roll",
    sixStreak: 0,
    turnDeadlineAt: null,
    revision: 0,
    matchOrigin: "direct",
    createdAt: AFTER,
    updatedAt: AFTER,
    ...overrides,
  };
}

function playerRows(count: number, subjects: (string | null)[] = []): LudoPlayerRow[] {
  return Array.from({ length: count }, (_, seat) => ({
    matchId: "m1",
    environment: "debug" as const,
    seat,
    subject: subjects[seat] === undefined ? `u${seat}` : subjects[seat],
    isBot: false,
    botDifficulty: null,
    displayNameCache: null,
    connectedAt: null,
    missCount: 0,
  }));
}

describe("ludoSeatColors", () => {
  it("puts 2 players on opposite corners (red, yellow)", () => {
    expect(ludoSeatColors(2)).toEqual(["red", "yellow"]);
  });

  it("keeps 3 players red/green/yellow and 4 players on every corner", () => {
    expect(ludoSeatColors(3)).toEqual(["red", "green", "yellow"]);
    expect(ludoSeatColors(4)).toEqual([...LUDO_COLOR_ORDER]);
  });

  it("legacy layout reproduces the adjacent red/green 2-player deal", () => {
    expect(ludoSeatColors(2, "legacy")).toEqual(["red", "green"]);
    expect(ludoSeatColors(4, "legacy")).toEqual(ludoSeatColors(4));
  });
});

describe("createMatchState seat colors", () => {
  it.each([LUDO_RULESET_CLASSIC, LUDO_RULESET_QUICK])("deals ludoSeatColors ($id)", (ruleset) => {
    for (const count of [2, 3, 4]) {
      const subjects = Array.from({ length: count }, (_, i) => `s${i}`);
      const state = createMatchState({ ruleset, subjects });
      expect(state.players.map((p) => p.color)).toEqual(ludoSeatColors(count));
    }
  });

  it("deals the legacy colors when asked", () => {
    const state = createMatchState({
      ruleset: LUDO_RULESET_QUICK,
      subjects: ["a", "b"],
      layout: "legacy",
    });
    expect(state.players.map((p) => p.color)).toEqual(["red", "green"]);
  });
});

describe("in-flight match protection", () => {
  it("derives the layout from the match creation time", () => {
    expect(ludoColorLayoutFor(BEFORE)).toBe("legacy");
    expect(ludoColorLayoutFor(AFTER)).toBe("current");
  });

  it("reconstructs a 2-player match created before the change as red/green", () => {
    const engine = reconstructEngineState(matchRow({ createdAt: BEFORE }), playerRows(2), []);
    expect(engine.players.map((p) => p.color)).toEqual(["red", "green"]);
  });

  it("reconstructs a 2-player match created after the change as red/yellow", () => {
    const engine = reconstructEngineState(matchRow(), playerRows(2), []);
    expect(engine.players.map((p) => p.color)).toEqual(["red", "yellow"]);
  });

  it("never recolors 3 or 4 player matches", () => {
    for (const createdAt of [BEFORE, AFTER]) {
      const three = reconstructEngineState(
        matchRow({ createdAt, seatCount: 4 }),
        playerRows(3),
        [],
      );
      expect(three.players.map((p) => p.color)).toEqual(["red", "green", "yellow"]);
      const four = reconstructEngineState(matchRow({ createdAt, seatCount: 4 }), playerRows(4), []);
      expect(four.players.map((p) => p.color)).toEqual([...LUDO_COLOR_ORDER]);
    }
  });

  it("reports waiting 2-player rosters with the colors the match will be dealt", () => {
    const waiting = (createdAt: string) =>
      publicStateFor(
        { players: playerRows(2, ["u0", null]), events: [] },
        matchRow({ status: "waiting", createdAt }),
      ).players.map((p) => p.color);
    expect(waiting(AFTER)).toEqual(["red", "yellow"]);
    expect(waiting(BEFORE)).toEqual(["red", "green"]);
  });
});
