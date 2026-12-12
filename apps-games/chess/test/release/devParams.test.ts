import { createGame, MAX_STARS, totalStars } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyOverrides,
  applyQaParams,
  longGameSans,
  parseQaParams,
  QA_MARKER,
  starResults,
} from "../../src/qa/devParams";
import { defaultSave } from "../../src/save/defaults";
import { createServices } from "../../src/services";
import { buildChunks } from "./paths";

const NOW = new Date(2026, 11, 10, 12, 0, 0);

describe("plies", () => {
  it("parses an even, clamped ply count", () => {
    expect(parseQaParams("?qa=plies:121").plies).toBe(120);
    expect(parseQaParams("?qa=plies:9999").plies).toBe(240);
  });

  it("builds a legal game of exactly that many plies for the layout audit", () => {
    const sans = longGameSans(120);
    expect(sans).toHaveLength(120);
    const game = createGame();
    for (const san of sans) expect(game.play(san).ok).toBe(true);
  });

  it("resumes as a vs-AI game with the long history", () => {
    const save = applyOverrides(defaultSave(), parseQaParams("?qa=plies:60"), {
      year: 2026,
      month: 12,
      day: 11,
    });
    expect(save.game?.mode).toBe("ai");
    expect(save.game?.moves).toHaveLength(60);
  });
});

describe("parseQaParams", () => {
  it("reads stars, rating, streak, onboarded and reset", () => {
    expect(parseQaParams("?qa=stars:105,rating:1400,streak:6,onboarded:1,reset:1")).toEqual({
      reset: true,
      stars: 105,
      rating: 1400,
      streak: 6,
      onboarded: true,
    });
  });

  it("clamps to the game limits and ignores junk", () => {
    expect(parseQaParams("?qa=stars:9999,rating:50,streak:5000,x:1,stars2:3,rating:abc")).toEqual({
      reset: false,
      stars: MAX_STARS,
      rating: 100,
      streak: 999,
    });
    expect(parseQaParams("?other=1")).toEqual({ reset: false });
    expect(parseQaParams("")).toEqual({ reset: false });
    expect(parseQaParams("?qa=onboarded:0").onboarded).toBe(false);
    expect(parseQaParams("?qa=design:studio")).toMatchObject({ design: "studio" });
    expect(parseQaParams("?qa=design:mobile").design).toBeUndefined();
  });
});

describe("starResults", () => {
  it("totals exactly the requested stars in puzzle order", () => {
    for (const total of [0, 1, 23, 24, 59, 60, 105, 179, 180, 999]) {
      expect(totalStars(starResults(total)), String(total)).toBe(Math.min(total, MAX_STARS));
    }
    expect(Object.values(starResults(4)).map((result) => result.stars)).toEqual([3, 1]);
  });
});

describe("applyOverrides", () => {
  const today = { year: 2026, month: 12, day: 10 };

  it("unlocks chapters and cosmetics with the stars", () => {
    const next = applyOverrides(defaultSave(), { reset: false, stars: 60 }, today);
    expect(totalStars(next.puzzles)).toBe(60);
    expect(next.unlocked.chapters).toEqual([1, 2, 3]);
    expect(next.unlocked.boards).toEqual([
      "shatranj",
      "tournament-green",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "walnut-ivory",
      "felt-parchment",
      "slate-brass",
    ]);
    expect(next.unlocked.pieces).toEqual([
      "royale",
      "club",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "ivory-ebony",
      "boxwood-rosewood",
      "brass-ink",
    ]);
    const all = applyOverrides(defaultSave(), { reset: false, stars: 180 }, today);
    expect(all.unlocked.chapters).toEqual([1, 2, 3, 4]);
    expect(all.unlocked.pieces).toContain("glass");
  });

  it("sets a rating with a matching peak", () => {
    const next = applyOverrides(defaultSave(), { reset: false, rating: 1400 }, today);
    expect(next.rating).toMatchObject({ rating: 1400, peak: 1400 });
  });

  it("sets a streak that continues today and awards the medallions below it", () => {
    const next = applyOverrides(defaultSave(), { reset: false, streak: 6 }, today);
    expect(next.daily.streak).toMatchObject({ current: 6, lastDay: "2026-12-09", medallions: [3] });
    expect(
      applyOverrides(next, { reset: false, streak: 0 }, today).daily.streak.lastDay,
    ).toBeNull();
  });

  it("marks onboarding done or not done", () => {
    expect(
      applyOverrides(defaultSave(), { reset: false, onboarded: true }, today).onboardingDone,
    ).toBe(true);
  });

  it("sets the selected design through the real design action", () => {
    const next = applyOverrides(defaultSave(), { reset: false, design: "studio" }, today);
    expect(next.settings).toMatchObject({
      appDesign: "studio",
      appTheme: "midnight",
      boardTheme: "midnight-arena",
      pieceSet: "midnight-arena",
    });
  });
});

describe("applyQaParams", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  const open = async () => {
    const services = createServices({
      adapter: createMemoryAdapter(),
      clock: () => NOW,
      delayMs: 0,
    });
    await services.start();
    return services;
  };

  it("moves the saved profile and persists it", async () => {
    const adapter = createMemoryAdapter();
    const services = createServices({ adapter, clock: () => NOW, delayMs: 0 });
    await services.start();
    expect(await applyQaParams(services, "?qa=stars:60,rating:1400,streak:6,onboarded:1")).toBe(
      true,
    );
    const save = services.state.save.get();
    expect(totalStars(save.puzzles)).toBe(60);
    expect(save.rating.rating).toBe(1400);
    expect(save.onboardingDone).toBe(true);
    const reopened = createServices({ adapter, clock: () => NOW, delayMs: 0 });
    await reopened.start();
    expect(totalStars(reopened.state.save.get().puzzles)).toBe(60);
  });

  it("does nothing without a qa query", async () => {
    const services = await open();
    expect(await applyQaParams(services, "?foo=bar")).toBe(false);
    expect(services.state.save.get().puzzles).toEqual({});
  });

  it("resets before applying", async () => {
    const services = await open();
    await applyQaParams(services, "?qa=stars:100");
    await applyQaParams(services, "?qa=reset:1,rating:900");
    const save = services.state.save.get();
    expect(save.puzzles).toEqual({});
    expect(save.rating.rating).toBe(900);
  });
});

describe("production bundle", () => {
  it("does not contain the dev QA helper", async () => {
    const chunks = await buildChunks("production");
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) {
      expect(chunk.code, chunk.fileName).not.toContain(QA_MARKER);
      expect(chunk.fileName).not.toContain("devParams");
    }
  }, 120000);

  it("does contain it in a development build, so the check can fail", async () => {
    const chunks = await buildChunks("development");
    expect(chunks.some((chunk) => chunk.code.includes(QA_MARKER))).toBe(true);
  }, 120000);
});
