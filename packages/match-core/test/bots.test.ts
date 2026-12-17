import { describe, expect, it } from "vitest";
import {
  BLUNDER_RATE,
  BOT_NAMES,
  CHESS_MIN_THINK_MS,
  chessThinkProfile,
  createRng,
  LUDO_THINK_PROFILE,
  persona,
  personaSeed,
  shouldBlunder,
  thinkTimeMs,
} from "../src";

const AVATARS = ["a1", "a2", "a3", "a4", "a5", "a6"];

describe("createRng", () => {
  it("is deterministic and stays in [0, 1)", () => {
    const a = createRng("seed");
    const b = createRng("seed");
    for (let i = 0; i < 100; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("differs across seeds", () => {
    expect(createRng("one")()).not.toBe(createRng("two")());
  });
});

describe("BOT_NAMES", () => {
  it("holds at least 300 unique, single-word, non-empty names", () => {
    expect(BOT_NAMES.length).toBeGreaterThanOrEqual(300);
    expect(new Set(BOT_NAMES).size).toBe(BOT_NAMES.length);
    for (const name of BOT_NAMES) {
      expect(name).toMatch(/^[A-Za-z]{2,12}$/);
    }
  });

  it("holds no obviously famous single names", () => {
    const famous = ["Elon", "Messi", "Beyonce", "Rihanna", "Madonna", "Drake", "Kobe", "Oprah"];
    for (const name of famous) expect(BOT_NAMES).not.toContain(name);
  });
});

describe("persona", () => {
  it("pins seed-to-persona outputs so pool edits are noticed", () => {
    // Personas must be persisted by adapters; this guards against silent pool changes.
    const pinned: [string, number, { name: string; avatarId: string }][] = [
      ["match-1", 0, { name: "Chipo", avatarId: "a5" }],
      ["match-1", 1, { name: "Finn", avatarId: "a5" }],
      ["match-2", 2, { name: "Fang2005", avatarId: "a1" }],
      ["abc", 3, { name: "Jose", avatarId: "a4" }],
    ];
    for (const [matchId, seat, expected] of pinned) {
      expect(persona(personaSeed(matchId, seat), { avatarIds: AVATARS })).toEqual(expected);
    }
  });

  it("is deterministic for a seed", () => {
    const seed = personaSeed("match-1", 1);
    const options = { avatarIds: AVATARS, humanRating: 1500 };
    expect(persona(seed, options)).toEqual(persona(seed, options));
  });

  it("varies across seats and matches", () => {
    const names = new Set<string>();
    for (let i = 0; i < 100; i++) {
      names.add(persona(personaSeed(`m-${i}`, i % 4), { avatarIds: AVATARS }).name);
    }
    expect(names.size).toBeGreaterThan(40);
  });

  it("picks an avatar from the supplied set", () => {
    for (let i = 0; i < 50; i++) {
      expect(AVATARS).toContain(persona(`s${i}`, { avatarIds: AVATARS }).avatarId);
    }
  });

  it("omits the rating without a human rating and keeps it near one otherwise", () => {
    expect(persona("x", { avatarIds: AVATARS }).rating).toBeUndefined();
    for (let i = 0; i < 200; i++) {
      const { rating } = persona(`r${i}`, { avatarIds: AVATARS, humanRating: 1500 });
      expect(rating).toBeDefined();
      expect(Math.abs((rating ?? 0) - 1500)).toBeLessThanOrEqual(60);
      expect(Number.isInteger(rating)).toBe(true);
    }
  });

  it("renders some names as handles within the length limit", () => {
    let handles = 0;
    for (let i = 0; i < 300; i++) {
      const { name } = persona(`h${i}`, { avatarIds: AVATARS });
      expect(name.length).toBeLessThanOrEqual(16);
      if (/[._\d]/.test(name)) handles += 1;
    }
    expect(handles).toBeGreaterThan(40);
    expect(handles).toBeLessThan(200);
  });

  it("never exposes a bot prefix or marker", () => {
    for (let i = 0; i < 200; i++) {
      expect(persona(`p${i}`, { avatarIds: AVATARS }).name.toLowerCase()).not.toMatch(
        /bot|^ai[_.\d]|\bai$/,
      );
    }
  });

  it("avoids the names it is told to avoid", () => {
    const avoid = [...BOT_NAMES];
    // With every name avoided the retry budget is exhausted but the call still returns.
    expect(persona("z", { avatarIds: AVATARS, avoidNames: avoid }).name.length).toBeGreaterThan(0);
    const first = persona("avoid-me", { avatarIds: AVATARS, handleChance: 0 }).name;
    const second = persona("avoid-me", {
      avatarIds: AVATARS,
      handleChance: 0,
      avoidNames: [first.toUpperCase()],
    }).name;
    expect(second).not.toBe(first);
  });

  it("fails fast without avatars", () => {
    expect(() => persona("x", { avatarIds: [] })).toThrow(RangeError);
  });
});

describe("thinkTimeMs", () => {
  it("is deterministic per seed and differs per move", () => {
    expect(thinkTimeMs("m:1:5", LUDO_THINK_PROFILE)).toBe(thinkTimeMs("m:1:5", LUDO_THINK_PROFILE));
    const samples = new Set<number>();
    for (let i = 0; i < 50; i++) samples.add(thinkTimeMs(`m:1:${i}`, LUDO_THINK_PROFILE));
    expect(samples.size).toBeGreaterThan(20);
  });

  it("stays inside the Ludo range with a median near 1.4 s", () => {
    const samples: number[] = [];
    for (let i = 0; i < 2_000; i++) samples.push(thinkTimeMs(`seed-${i}`, LUDO_THINK_PROFILE));
    for (const sample of samples) {
      expect(sample).toBeGreaterThanOrEqual(600);
      expect(sample).toBeLessThanOrEqual(3_500);
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)] as number;
    expect(median).toBeGreaterThan(1_250);
    expect(median).toBeLessThan(1_550);
  });

  it("is right-skewed like a log-normal", () => {
    const samples: number[] = [];
    for (let i = 0; i < 2_000; i++) samples.push(thinkTimeMs(`skew-${i}`, LUDO_THINK_PROFILE));
    const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    samples.sort((a, b) => a - b);
    expect(mean).toBeGreaterThan(samples[Math.floor(samples.length / 2)] as number);
  });

  it("rejects an inverted range", () => {
    expect(() => thinkTimeMs("x", { medianMs: 1, sigma: 1, minMs: 5, maxMs: 2 })).toThrow(
      RangeError,
    );
  });
});

describe("chessThinkProfile", () => {
  it("keeps the 0.8 s floor while the clock is healthy", () => {
    const profile = chessThinkProfile({ remainingMs: 60_000, complexity: 0 });
    expect(profile.minMs).toBe(CHESS_MIN_THINK_MS);
    for (let i = 0; i < 200; i++) {
      expect(thinkTimeMs(`c${i}`, profile)).toBeGreaterThanOrEqual(CHESS_MIN_THINK_MS);
    }
  });

  it("shrinks the floor on a nearly empty clock so the bot cannot flag itself", () => {
    const profile = chessThinkProfile({ remainingMs: 500, complexity: 1 });
    expect(profile.minMs).toBeLessThan(CHESS_MIN_THINK_MS);
    for (let i = 0; i < 200; i++) {
      expect(thinkTimeMs(`low${i}`, profile)).toBeLessThanOrEqual(500 * 0.25);
    }
  });

  it("thinks longer in sharper positions and shorter on a short clock", () => {
    const quiet = chessThinkProfile({ remainingMs: null, complexity: 0 });
    const sharp = chessThinkProfile({ remainingMs: null, complexity: 1 });
    expect(sharp.medianMs).toBeGreaterThan(quiet.medianMs);
    const hurried = chessThinkProfile({ remainingMs: 20_000, complexity: 1 });
    expect(hurried.medianMs).toBeLessThan(sharp.medianMs);
    expect(hurried.maxMs).toBeLessThanOrEqual(4_000);
  });
});

describe("shouldBlunder", () => {
  const rate = (difficulty: "easy" | "medium" | "hard" | number, n = 5_000): number => {
    let hits = 0;
    for (let i = 0; i < n; i++) if (shouldBlunder(`blunder-${i}`, difficulty)) hits += 1;
    return hits / n;
  };

  it("is deterministic per seed", () => {
    expect(shouldBlunder("a", "easy")).toBe(shouldBlunder("a", "easy"));
  });

  it("follows the per-difficulty rates", () => {
    expect(rate("easy")).toBeCloseTo(BLUNDER_RATE.easy, 1);
    expect(rate("medium")).toBeCloseTo(BLUNDER_RATE.medium, 1);
    expect(rate("hard")).toBeCloseTo(BLUNDER_RATE.hard, 1);
  });

  it("supports explicit rates and rejects invalid ones", () => {
    expect(rate(0, 100)).toBe(0);
    expect(rate(1, 100)).toBe(1);
    expect(() => shouldBlunder("a", 1.2)).toThrow(RangeError);
    expect(() => shouldBlunder("a", Number.NaN)).toThrow(RangeError);
  });
});
