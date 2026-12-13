import {
  buildHandicapFen,
  CHESS960_COUNT,
  chess960Fen,
  START_FEN,
  timeControl,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import type { LastGameConfig } from "../../src/save/config-types";
import { randomChess960Id, routeOfConfig } from "../../src/screens/quickstart/config";

const pass = (extra: Partial<NonNullable<LastGameConfig["pass"]>>, time: LastGameConfig["time"]) =>
  ({
    mode: "pass",
    opponent: null,
    side: "white",
    time,
    pass: { names: ["Asha", "Ben"], flipAfterTurn: false, startMode: "standard", ...extra },
  }) satisfies LastGameConfig;

describe("routeOfConfig", () => {
  it("repeats a game vs the computer and keeps a random side random", () => {
    const route = routeOfConfig(
      { mode: "ai", opponent: "ingrid", side: "random", time: timeControl(5, 0) },
      1,
    );
    expect(route).toMatchObject({
      mode: "ai",
      opponent: "ingrid",
      side: "random",
      resume: false,
      time: timeControl(5, 0),
      quickStart: true,
    });
  });

  it("carries names, seating and separate clocks of Pass and Play", () => {
    const split = { white: timeControl(10, 2), black: timeControl(3, 5) };
    const route = routeOfConfig(pass({}, split), 1);
    expect(route.time).toBeNull();
    expect(route.pass).toMatchObject({
      names: ["Asha", "Ben"],
      flipAfterTurn: false,
      startMode: "standard",
      startFen: START_FEN,
      perSideClock: split,
    });
  });

  it("rebuilds a handicap position from the saved squares", () => {
    const route = routeOfConfig(
      pass({ startMode: "handicap", handicap: { white: ["d1"], black: ["a8", "h8"] } }, null),
      1,
    );
    expect(route.pass?.startFen).toBe(buildHandicapFen([3, 56, 63]));
    expect(route.time).toBeNull();
  });

  it("shuffles a random Chess960 position on each quick start and repeats a fixed one", () => {
    const random = pass({ startMode: "chess960", chess960Id: "random" }, null);
    const ids = new Set(
      [1, 2, 3, 4, 5, 6].map((seed) => routeOfConfig(random, seed).pass?.chess960Id),
    );
    expect(ids.size).toBeGreaterThan(1);
    for (const id of ids) {
      expect(id).toBeGreaterThanOrEqual(0);
      expect(id).toBeLessThan(CHESS960_COUNT);
    }
    const fixed = routeOfConfig(pass({ startMode: "chess960", chess960Id: 518 }, null), 9);
    expect(fixed.pass?.chess960Id).toBe(518);
    expect(fixed.pass?.startFen).toBe(chess960Fen(518));
    expect(randomChess960Id(5)).toBe(randomChess960Id(5));
  });
});
