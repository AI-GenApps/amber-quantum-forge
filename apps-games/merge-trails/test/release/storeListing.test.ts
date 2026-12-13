import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CHAPTER_NAMES, LEVEL_COUNT, LEVELS_PER_CHAPTER } from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { APP_DIR, IOS_APP_DIR, KB_DIR, REPO_ROOT } from "./paths";

const LISTING = readFileSync(join(KB_DIR, "store-listing.md"), "utf8");
const CONFIG = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");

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

  it("keeps the app name equal to brand.ts and the Capacitor app name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    expect(CONFIG).toContain(`appName: "${row?.[1]}"`);
    expect((row?.[1] ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
  });

  it("proposes three distinct names within the limit, the working name first", () => {
    const rows = [...LISTING.matchAll(/^\| ([123]) \| \*\*(.+?)\*\*/gm)];
    const names = rows.map((row) => row[2] ?? "");
    expect(names).toHaveLength(3);
    expect(names[0]).toBe(GAME_TITLE);
    expect(new Set(names).size).toBe(3);
    for (const name of names) expect(name.length).toBeLessThanOrEqual(NAME_LIMIT);
    for (const name of names) expect(name).not.toMatch(/2048|threes/i);
  });

  it("lists the same package id and version as Capacitor and the native projects", () => {
    const id = /appId: "([^"]+)"/.exec(CONFIG)?.[1];
    expect(id).toBe("app.w3dev.mergetrails");
    expect(LISTING).toContain(`\`${id}\``);
    expect(LISTING).toContain("1.0.0 (1)");
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(LEVEL_COUNT).toBe(40);
    expect(LEVELS_PER_CHAPTER).toBe(8);
    expect(long).toContain(`${LEVEL_COUNT} handmade levels in five chapters`);
    expect(CHAPTER_NAMES).toHaveLength(5);
    for (const chapter of CHAPTER_NAMES) expect(long).toContain(chapter);
    expect(long).toContain("4x4 and 5x5 boards");
    expect(long).toContain("Twelve tiers");
    expect(long).toContain("three stars");
    expect(long).toMatch(/Ice cracks and melts when a merge happens next to it/);
    expect(long).toMatch(/Stones never move/);
    expect(long).toMatch(/Locks open only when a key tile slides into them/);
    expect(long).toContain("Endless mode");
    expect(long).toContain("Daily Trail");
    expect(long).toContain("server replays your moves");
    expect(long).toContain("No ads. No in-app purchases. No tracking.");
    expect(long).toContain("Offline play never touches the internet");
    expect(copy["short-description"]).toContain("40 puzzles");
    expect(copy.promo).toContain("40 handmade levels");
    expect(copy["whats-new"]).toContain("40 handmade levels");
  });

  it("keeps copy original: no existing game or brand names", () => {
    const everything = Object.values(copy).join("\n");
    expect(everything).not.toMatch(/2048|threes|triple town|candy|tetris/i);
  });

  it("keeps the content rating and data safety answers consistent with the online features", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toMatch(
      /\| Data collected \| Only when the player uses online features: \(1\)/,
    );
    expect(LISTING).toContain("(2) the optional display name");
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toContain("Identifiers > User ID");
    expect(LISTING).toContain("Other User Content (display name)");
    expect(LISTING).toContain("Gameplay Content (cloud save, daily moves and score)");
    expect(LISTING).toContain("Data used to track you: none");
    expect(LISTING).toContain("`android.permission.INTERNET` only");
    expect(LISTING).toContain("Settings > Account > Delete account");
    expect(LISTING).toContain("Category");
    expect(LISTING).toMatch(/primary Games, subgenre Puzzle/);
    expect(LISTING).toMatch(/Google Play:\*\* Games > Puzzle/);
  });

  it("matches the iOS privacy manifest data types to the labels", () => {
    const manifest = readFileSync(join(IOS_APP_DIR, "App", "PrivacyInfo.xcprivacy"), "utf8");
    const types = [...manifest.matchAll(/<string>(NSPrivacyCollectedDataType\w+)<\/string>/g)]
      .map((match) => match[1] ?? "")
      .filter((value) => !value.includes("Purpose"));
    expect(types.sort()).toEqual([
      "NSPrivacyCollectedDataTypeGameplayContent",
      "NSPrivacyCollectedDataTypeOtherUserContent",
      "NSPrivacyCollectedDataTypeUserID",
    ]);
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(manifest).not.toContain("ProductInteraction");
  });

  it("names the privacy and support paths and the pages exist for this game", () => {
    expect(LISTING).toContain("`/arcade/merge-trails/privacy`");
    expect(LISTING).toContain("`/arcade/merge-trails/support`");
    const games = readFileSync(join(REPO_ROOT, "apps/web/app/arcade/games.ts"), "utf8");
    expect(games).toContain('id: "merge-trails"');
    expect(games).toContain('bundleId: "app.w3dev.mergetrails"');
    for (const page of ["privacy", "support"]) {
      expect(existsSync(join(REPO_ROOT, "apps/web/app/arcade/[game]", page, "page.tsx"))).toBe(
        true,
      );
    }
    expect(existsSync(join(REPO_ROOT, "docs-public/legal/arcade-privacy-policy.md"))).toBe(true);
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
