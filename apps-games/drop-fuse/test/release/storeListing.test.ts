import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { COLS, MAX_TIER, ROWS, WIN_TIER } from "@web-games/drop-fuse-core";
import { describe, expect, it } from "vitest";
import { GAME_TAGLINE, GAME_TITLE } from "../../src/brand";
import { UNDOS_PER_GAME } from "../../src/state/profile";
import { APP_DIR, KB_DIR, REPO_ROOT } from "./paths";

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
const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");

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

  it("keeps the app name within 30 characters and equal to brand.ts and the Capacitor app name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    expect(config).toContain(`appName: "${row?.[1]}"`);
    expect((row?.[1] ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
  });

  it("proposes three original names with the working name first", () => {
    const rows = [...LISTING.matchAll(/^\| (\d) \| \*\*(.+?)\*\* \| (\d+) \|/gm)];
    expect(rows.map((row) => row[2])).toEqual([GAME_TITLE, "Spark Cascade", "Ember Drop"]);
    for (const row of rows) {
      expect(row[2]?.length).toBe(Number(row[3]));
      expect(Number(row[3])).toBeLessThanOrEqual(NAME_LIMIT);
    }
    for (const row of rows) expect(row[2]).not.toMatch(/2048|threes/i);
  });

  it("lists the same package id, team and version as the native projects", () => {
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.dropfuse");
    expect(LISTING).toContain(`\`${id}\``);
    expect(LISTING).toContain("`54GU9HH6YU`");
    expect(LISTING).toContain("version 1.0.0, build 1");
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
    expect(words.join(",")).not.toMatch(/2048|threes/);
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect([COLS, ROWS, MAX_TIER, WIN_TIER, UNDOS_PER_GAME]).toEqual([5, 7, 12, 10, 3]);
    expect(long).toContain("five columns");
    expect(long).toContain("A column can hold seven tiles");
    expect(long).toContain("12 tiers from Spark to Supernova");
    expect(long).toContain("Reach the Star tier to win");
    expect(long).toContain("next tile and a two-tile preview");
    expect(long).toContain("three undos per game");
    expect(long).toContain("Daily Drop");
    expect(long).toContain("Scores are checked by replaying your moves on the server");
    expect(long).toContain("Fully playable offline, with no ads and no sign-up");
    expect(long).toContain("Offline play never touches the internet");
    expect(long).toContain(
      "an anonymous account id, an optional display name and your game results",
    );
    expect(long).toContain("delete all of your online data inside the app");
    expect(GAME_TAGLINE).toContain("combos");
    expect(copy.promo).toContain("five columns");
    expect(copy["whats-new"]).toContain("Daily Drop");
    expect(copy["whats-new"]).toContain("12 tiers");
  });

  it("makes no claim that the game does not have (no music, chat, ads or purchases)", () => {
    const all = Object.values(copy).join("\n");
    expect(all).not.toMatch(/\b(multiplayer|chat with|music|in-app purchase|subscription)\b/i);
  });

  it("keeps the content rating and data safety answers consistent with the online features", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toMatch(
      /\| Data collected \| Only when the player uses online features: \(1\)/,
    );
    expect(LISTING).toContain("(2) the optional display name");
    expect(LISTING).toContain(
      "(3) game data: the cloud save and the move list and score of daily games",
    );
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toMatch(/\| Network access \| Used only for the optional online features/);
    expect(LISTING).toContain("`android.permission.INTERNET`");
    expect(LISTING).toContain("`android.permission.VIBRATE`");
    expect(LISTING).toContain("Identifiers > User ID");
    expect(LISTING).toContain("User Content > Gameplay Content");
    expect(LISTING).toContain("Tracking: none");
    expect(LISTING).toContain("no chat, no free-text messages");
    expect(LISTING).not.toContain("Drop & Fuse collects no data");
  });

  it("matches the iOS privacy manifest data types", () => {
    const manifest = readFileSync(join(APP_DIR, "ios/App/App/PrivacyInfo.xcprivacy"), "utf8");
    const types = [...manifest.matchAll(/<string>(NSPrivacyCollectedDataType[A-Za-z]+)<\/string>/g)]
      .map((m) => m[1])
      .filter((name) => !name?.includes("Purpose"));
    expect(types).toEqual([
      "NSPrivacyCollectedDataTypeUserID",
      "NSPrivacyCollectedDataTypeGameplayContent",
      "NSPrivacyCollectedDataTypeOtherUserContent",
    ]);
  });

  it("names the privacy and support paths, and the pages exist and know the game", () => {
    expect(LISTING).toContain("`/arcade/drop-fuse/privacy`");
    expect(LISTING).toContain("`/arcade/drop-fuse/support`");
    expect(existsSync(join(REPO_ROOT, "apps/web/app/arcade/[game]/privacy/page.tsx"))).toBe(true);
    expect(existsSync(join(REPO_ROOT, "apps/web/app/arcade/[game]/support/page.tsx"))).toBe(true);
    const games = readFileSync(join(REPO_ROOT, "apps/web/app/arcade/games.ts"), "utf8");
    expect(games).toContain('id: "drop-fuse", name: "Drop & Fuse", bundleId: "app.w3dev.dropfuse"');
    expect(LISTING).toContain("docs-public/legal/arcade-privacy-policy.md");
    expect(existsSync(join(REPO_ROOT, "docs-public/legal/arcade-privacy-policy.md"))).toBe(true);
  });

  it("lists the category and the open questions the owner must answer", () => {
    expect(LISTING).toContain("**Play: Games > Puzzle.**");
    expect(LISTING).toContain("primary Games, subgenre Puzzle");
    const questions = readFileSync(join(KB_DIR, "open-questions.md"), "utf8");
    expect(questions).toMatch(/confirm (the )?store name/i);
    expect(questions).toContain("App Store Connect app record for `app.w3dev.dropfuse`");
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
