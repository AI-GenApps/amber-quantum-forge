import { describe, expect, it } from "vitest";
import {
  ARCADE_GAMES,
  arcadeApiPaths,
  isArcadeGameId,
  MAX_SAVE_PAYLOAD_BYTES,
  parseDailySubmit,
  parsePutSave,
} from "../src/index";

describe("api paths and games", () => {
  it("builds every route under the game slug", () => {
    const paths = arcadeApiPaths("tide-tiles");
    expect(paths.profile).toBe("/api/games/arcade/tide-tiles/profile");
    expect(paths.leaderboard).toBe("/api/games/arcade/tide-tiles/daily/leaderboard");
    expect(Object.values(paths).every((p) => p.startsWith("/api/games/arcade/tide-tiles/"))).toBe(
      true,
    );
  });

  it("lists the six games with unique slugs and bundle ids", () => {
    expect(ARCADE_GAMES.map((g) => g.id)).toEqual([
      "tide-tiles",
      "hex-hive",
      "drop-fuse",
      "merge-trails",
      "element-forge",
      "crowd-cannon",
    ]);
    expect(new Set(ARCADE_GAMES.map((g) => g.bundleId)).size).toBe(6);
    expect(isArcadeGameId("hex-hive")).toBe(true);
    expect(isArcadeGameId("chess")).toBe(false);
    expect(isArcadeGameId(3)).toBe(false);
  });
});

describe("request parsing", () => {
  it("accepts a daily submission", () => {
    expect(parseDailySubmit({ date: "2026-12-13", moves: "ABC" })).toEqual({
      ok: true,
      value: { date: "2026-12-13", moves: "ABC" },
    });
  });

  it("rejects bad daily submissions", () => {
    for (const body of [
      null,
      [],
      { date: "13/12/2026", moves: "A" },
      { date: "2026-12-13", moves: "" },
      { date: "2026-12-13", moves: 5 },
      { date: "2026-12-13", moves: "A".repeat(20001) },
    ]) {
      expect(parseDailySubmit(body).ok).toBe(false);
    }
  });

  it("accepts and rejects save writes", () => {
    const good = { baseRevision: 0, version: 1, payload: { a: 1 } };
    expect(parsePutSave(good)).toEqual({ ok: true, value: good });
    for (const body of [
      "x",
      { ...good, baseRevision: -1 },
      { ...good, baseRevision: 1.5 },
      { ...good, version: 0 },
      { baseRevision: 0, version: 1 },
      { ...good, payload: "x".repeat(MAX_SAVE_PAYLOAD_BYTES + 1) },
    ]) {
      expect(parsePutSave(body).ok).toBe(false);
    }
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(parsePutSave({ ...good, payload: circular }).ok).toBe(false);
  });
});
