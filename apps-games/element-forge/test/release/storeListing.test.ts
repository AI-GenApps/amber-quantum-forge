import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALYST_EVERY, ELEMENT_COUNT, ELEMENTS, UNDO_LIMIT } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { APP_DIR, KB_DIR, REPO_ROOT, read } from "./paths";

const LISTING = read(KB_DIR, "store-listing.md");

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

  it("keeps the app name equal to the brand and the Capacitor app name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    expect(config).toContain(`appName: "${row?.[1]}"`);
    expect((row?.[1] ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
  });

  it("proposes three original names with the working name first", () => {
    const rows = [...LISTING.matchAll(/^\| ([123]) \| \*\*(.+?)\*\* \| (\d+) \|/gm)];
    expect(rows.map((row) => row[1])).toEqual(["1", "2", "3"]);
    const names = rows.map((row) => row[2] ?? "");
    expect(names[0]).toBe(GAME_TITLE);
    expect(new Set(names).size).toBe(3);
    for (const row of rows) {
      expect((row[2] ?? "").length).toBe(Number(row[3]));
      expect(Number(row[3])).toBeLessThanOrEqual(NAME_LIMIT);
    }
    expect(names.join(" ")).not.toMatch(/2048|threes/i);
  });

  it("lists the same package id as Capacitor", () => {
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.elementforge");
    expect(LISTING).toContain(`\`${id}\``);
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(ELEMENT_COUNT).toBe(12);
    expect(long).toContain("12 small illustrated objects");
    expect(long).toContain("The board is 4 by 4");
    expect(long).toContain(`Every ${CATALYST_EVERY} moves`);
    expect(long).toContain(`up to ${UNDO_LIMIT} moves`);
    expect(copy["short-description"]).toContain("12 materials");
    expect(copy["short-description"]).toMatch(/no ads/i);
    expect(long).toContain("Fill all 12 entries");
    expect(long).toContain("one attempt per day and no undo");
    expect(long).toContain("no ads, no purchases and no tracking");
    for (const element of ELEMENTS) {
      if (["pebble", "forge-heart"].includes(element.id)) continue;
      expect(long.toLowerCase(), element.id).toContain(element.name.toLowerCase());
    }
    expect(long).toContain("Forge Heart");
  });

  it("keeps the content rating, data safety and privacy labels consistent with the online features built", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toMatch(
      /\| Data collected \| Only when the player uses online features: \(1\) an account id/,
    );
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toMatch(/\| Network access \| Used only for the optional online features/);
    expect(LISTING).toContain("| Permissions | `android.permission.INTERNET` only");
    expect(LISTING).toContain("Identifiers > User ID; Gameplay Content");
    expect(LISTING).toContain("Settings, Account and cloud save, Delete account");
    expect(LISTING).toContain("Tracking: none");
    expect(LISTING).not.toContain("Element Forge collects no data");
  });

  it("names the privacy and support pages and they exist", () => {
    expect(LISTING).toContain("| Privacy policy URL | `/arcade/element-forge/privacy`");
    expect(LISTING).toContain("| Support URL | `/arcade/element-forge/support`");
    const games = readFileSync(join(REPO_ROOT, "apps/web/app/arcade/games.ts"), "utf8");
    expect(games).toContain(`id: "element-forge"`);
    for (const page of ["privacy", "support"]) {
      expect(
        readFileSync(join(REPO_ROOT, "apps/web/app/arcade/[game]", page, "page.tsx"), "utf8"),
      ).toContain("ARCADE_LEGAL_GAMES");
    }
  });

  it("states the category and the unfinished human steps outside the copy", () => {
    expect(LISTING).toContain("**Play: Games > Puzzle.**");
    expect(LISTING).toContain("primary Games, subgenre Puzzle");
    const questions = read(KB_DIR, "open-questions.md");
    expect(questions).toMatch(/Confirm the store name/);
    expect(questions).toMatch(/App Store Connect app record for `app\.w3dev\.elementforge`/);
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
