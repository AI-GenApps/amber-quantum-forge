import { existsSync, readFileSync } from "node:fs";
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
    expect(long).toMatch(/No ads, no sign-up/);
    expect(long).toMatch(/Chat is a short list of friendly phrases/);
    expect(long).toContain("Bullet 1+0 and 2+1, blitz 3+2 and 5+0, rapid 10+0 and 15+10");
    expect(long).toContain("Offline modes never touch the internet");
    expect(long).toContain("anonymous guest id, your nickname, your moves and your rating");
    expect(long).toContain("A weekly streak freeze forgives one missed day");
    expect(long).toContain(
      "Online matches may include AI opponents when no other player is available.",
    );
    expect(long).not.toContain("real opponent");
    expect(long).toContain("Five opponents");
    expect(PERSONAS).toHaveLength(5);
    for (const persona of PERSONAS) {
      expect(long, persona.id).toContain(persona.id.charAt(0).toUpperCase() + persona.id.slice(1));
    }
    expect(copy["whats-new"]).toContain("online play");
    expect(copy["whats-new"]).toContain("chess clocks");
    expect(copy["short-description"]).toContain("60 puzzles");
    expect(copy["short-description"]).toContain("online");
    expect(copy.promo).toContain("60 tactics puzzles");
    expect(copy.promo).toContain("online");
  });

  it("keeps the content rating and data safety answers consistent with online play", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toMatch(
      /\| Data collected \| Only when playing online: \(1\) an anonymous guest id/,
    );
    expect(LISTING).toContain("(2) the nickname the player types");
    expect(LISTING).toContain("(3) game activity: moves, results, time control and online rating");
    expect(LISTING).toContain("Offline modes collect nothing");
    expect(LISTING).toMatch(/\| Network access \| Used only for online play/);
    expect(LISTING).toContain("relay.zyberstudio.com");
    expect(LISTING).toContain("| Permissions | `android.permission.INTERNET` only");
    expect(LISTING).toContain("preset phrases, no free text");
    expect(LISTING).not.toContain("Chess collects no data");
    expect(LISTING).not.toContain("None used by the app");
  });

  it("names the privacy policy page and it exists", () => {
    expect(LISTING).toContain("docs-public/legal/chess-privacy-policy.md");
    expect(
      existsSync(join(APP_DIR, "..", "..", "docs-public", "legal", "chess-privacy-policy.md")),
    ).toBe(true);
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
