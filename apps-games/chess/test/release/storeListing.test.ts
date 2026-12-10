import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ARCHIVE_DAYS, CHAPTERS, PERSONAS, TOTAL_PUZZLES } from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { APP_DIR, KB_DIR } from "./paths";

const LISTING = readFileSync(join(KB_DIR, "store-listing.md"), "utf8");

const fields = (markdown: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const match of markdown.matchAll(/```text\n([\s\S]*?)```/g)) {
    const [name, ...body] = (match[1] ?? "").split("\n");
    out[(name ?? "").trim()] = body.join("\n").trim();
  }
  return out;
};

const LIMITS = {
  "short-description": 80,
  subtitle: 30,
  "long-description": 4000,
  keywords: 100,
  promo: 170,
  "whats-new": 4000,
} as const;

const NAME_LIMIT = 30;

describe("store listing copy", () => {
  const copy = fields(LISTING);

  it("has every field as a fenced text block", () => {
    expect(Object.keys(copy).sort()).toEqual(Object.keys(LIMITS).sort());
  });

  for (const [name, limit] of Object.entries(LIMITS)) {
    it(`keeps ${name} within ${limit} characters`, () => {
      const text = copy[name] ?? "";
      expect(text.length).toBeGreaterThan(0);
      expect([...text].length).toBeLessThanOrEqual(limit);
    });
  }

  it("keeps the app name within 30 characters and equal to the Capacitor app name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    expect(config).toContain(`appName: "${row?.[1]}"`);
    expect((row?.[1] ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
  });

  it("lists the same package id as Capacitor", () => {
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.chess");
    expect(LISTING).toContain(`\`${id}\``);
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(long).toContain(`${TOTAL_PUZZLES} hand-made puzzles`);
    expect(long).toContain(`60 puzzles in four chapters`);
    expect(CHAPTERS).toHaveLength(4);
    expect(long).toContain(`last ${ARCHIVE_DAYS} days`);
    expect(long).toMatch(/No account, no ads/);
    expect(long).toMatch(/Chess collects no data/);
    expect(long).toContain("A weekly streak freeze forgives one missed day");
    expect(long).toContain("Five opponents");
    expect(PERSONAS).toHaveLength(5);
    for (const persona of PERSONAS) {
      expect(long, persona.id).toContain(persona.id.charAt(0).toUpperCase() + persona.id.slice(1));
    }
    expect(copy["whats-new"]).toContain("60 puzzles");
    expect(copy["short-description"]).toContain("60 puzzles");
    expect(copy.promo).toContain("60 tactics puzzles");
  });

  it("keeps the content rating answers consistent with the offline game", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toContain("| Data collected or shared | None. Save data stays on the device |");
    expect(LISTING).toContain("| Network access | None used by the app |");
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
