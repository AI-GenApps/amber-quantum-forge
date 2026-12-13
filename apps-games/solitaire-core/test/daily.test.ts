import { describe, expect, it } from "vitest";
import { certifiedDeal, certifiedSolution } from "../src/certified";
import { CERTIFIED_SEEDS } from "../src/content/seeds";
import {
  archiveDates,
  DAILY_GENERATOR,
  dailyDeal,
  dailyIndex,
  dailyOptions,
  spiderDailySuits,
} from "../src/daily";
import { addDays, dateFromUtcMs, formatDate } from "../src/dates";
import { replay } from "../src/replay";
import { optionsKey, VARIANT_IDS } from "../src/types";
import { isCertified, winnableDeal } from "../src/winnable";

const START = { year: 2026, month: 12, day: 13 };

describe("daily deals", () => {
  it("names its generator", () => {
    expect(DAILY_GENERATOR).toBe("sol-daily-1");
  });

  it.each(VARIANT_IDS)("%s: is deterministic and points to a certified deal", (variant) => {
    for (let offset = 0; offset < 60; offset++) {
      const date = addDays(START, offset);
      const a = dailyDeal(variant, date);
      const b = dailyDeal(variant, date);
      expect(a).not.toBeNull();
      expect(a).toEqual(b);
      expect(a?.date).toBe(formatDate(date));
      expect(a && isCertified(a.deal)).toBe(true);
      expect(a && CERTIFIED_SEEDS[a.key]?.[a.index]).toBe(a?.deal.seed);
    }
  });

  it.each(VARIANT_IDS)("%s: 365 consecutive dates are all different deals", (variant) => {
    const seeds = new Set<number>();
    for (let offset = 0; offset < 365; offset++) {
      const daily = dailyDeal(variant, addDays(START, offset));
      seeds.add(daily?.deal.seed ?? -1);
    }
    expect(seeds.size).toBe(365);
    expect(seeds.has(-1)).toBe(false);
  });

  it.each(VARIANT_IDS)("%s: every daily deal replays to a win", (variant) => {
    for (let offset = 0; offset < 10; offset++) {
      const daily = dailyDeal(variant, addDays(START, offset * 41));
      const moves = daily && certifiedSolution(daily.deal);
      expect(moves).toBeTruthy();
      const result = daily && moves ? replay(daily.deal, moves) : null;
      expect(result?.ok && result.won).toBe(true);
    }
  });

  it("uses Klondike draw one, FreeCell and the strongest certified Spider", () => {
    expect(optionsKey(dailyOptions("klondike"))).toBe("klondike-d1");
    expect(optionsKey(dailyOptions("freecell"))).toBe("freecell");
    expect(optionsKey(dailyOptions("spider"))).toBe(`spider-s${spiderDailySuits()}`);
    expect(spiderDailySuits()).toBeGreaterThanOrEqual(2);
  });

  it("differs from day to day and between variants", () => {
    const a = dailyDeal("klondike", START);
    const b = dailyDeal("klondike", addDays(START, 1));
    const c = dailyDeal("freecell", START);
    expect(a?.deal.seed).not.toBe(b?.deal.seed);
    expect(a?.key).not.toBe(c?.key);
  });

  it("is a fixed permutation index for one day and wraps through the list", () => {
    const size = CERTIFIED_SEEDS.freecell?.length ?? 0;
    expect(size).toBeGreaterThanOrEqual(400);
    const first = dailyIndex("freecell", size, START);
    expect(dailyIndex("freecell", size, addDays(START, size))).toBe(first);
    expect(dailyIndex("freecell", size, addDays(START, -size))).toBe(first);
  });

  it("converts a UTC timestamp to the right calendar day", () => {
    expect(formatDate(dateFromUtcMs(Date.UTC(2026, 11, 13, 23, 59, 59)))).toBe("2026-12-13");
    expect(formatDate(dateFromUtcMs(Date.UTC(2026, 11, 14, 0, 0, 0)))).toBe("2026-12-14");
    expect(formatDate(dateFromUtcMs(0))).toBe("1970-01-01");
  });

  it("lists thirty archive days before today", () => {
    const days = archiveDates(START);
    expect(days).toHaveLength(30);
    expect(formatDate(days[0] ?? START)).toBe("2026-12-12");
    expect(formatDate(days[29] ?? START)).toBe("2026-11-13");
  });
});

describe("winnable deals", () => {
  it("draws from the certified list and wraps around", () => {
    const options = dailyOptions("freecell");
    const deal = winnableDeal(options, 0);
    expect(deal && isCertified(deal)).toBe(true);
    const size = CERTIFIED_SEEDS.freecell?.length ?? 1;
    expect(winnableDeal(options, size)?.seed).toBe(deal?.seed);
    expect(winnableDeal(options, -1)?.seed).toBe(CERTIFIED_SEEDS.freecell?.[size - 1]);
  });

  it("returns nothing for option sets with no certified list", () => {
    expect(winnableDeal({ variant: "klondike", draw: 1, redeals: 1 }, 0)).toBeNull();
    expect(certifiedDeal({ variant: "klondike", draw: 1, redeals: 1 }, 0)).toBeNull();
  });
});
