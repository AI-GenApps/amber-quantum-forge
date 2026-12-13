import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_TIDE, MAX_TIER, RECEDE_TIER, TIDE_PERIOD } from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { UNDO_LIMIT } from "../../src/save/meta";
import { APP_DIR, KB_DIR, REPO_ROOT } from "./paths";

const LISTING = readFileSync(join(KB_DIR, "store-listing.md"), "utf8");
const QUESTIONS = readFileSync(join(KB_DIR, "open-questions.md"), "utf8");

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

  it("keeps the app name within 30 characters and equal to the brand and the Capacitor name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    expect(config).toContain(`appName: "${row?.[1]}"`);
    expect((row?.[1] ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
  });

  it("proposes three original names with the working name first", () => {
    const rows = [...LISTING.matchAll(/^\| ([123]) \| \*\*(.+?)\*\*/gm)].map((m) => m[2]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toBe(GAME_TITLE);
    expect(new Set(rows).size).toBe(3);
    for (const name of rows) {
      expect((name ?? "").length).toBeLessThanOrEqual(NAME_LIMIT);
      expect(name ?? "", "no borrowed brand").not.toMatch(/2048|threes/i);
    }
  });

  it("lists the same package id and version as Capacitor and the native projects", () => {
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.tidetiles");
    expect(LISTING).toContain(`\`${id}\``);
    expect(LISTING).toContain("1.0.0 (1)");
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
    expect(words).not.toContain("2048");
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(long).toContain(`Every ${TIDE_PERIOD} swipes the tide rises one row from the bottom`);
    expect(MAX_TIDE).toBe(2);
    expect(long).toContain("up to two rows");
    expect(long).toContain("Build a scallop or better and the tide recedes one row");
    expect(RECEDE_TIER).toBe(6);
    expect(long).toContain(`Fifteen finds to discover`);
    expect(MAX_TIER).toBe(15);
    expect(long).toContain(`Take back up to ${UNDO_LIMIT} swipes per run`);
    expect(long).toContain("one attempt and no undo");
    expect(long).toContain("replaying your swipes");
    expect(long).toContain("The whole game works offline");
    expect(long).toContain("Offline play collects nothing");
    expect(long).toContain("no ads, no purchases and no tracking");
    expect(copy["short-description"]).toContain("tide");
    expect(copy.promo).toContain("daily board");
    expect(copy["whats-new"]).toContain("Daily Tide");
  });

  it("keeps the content rating and privacy answers consistent with the online features", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None. No analytics SDK. No tracking |");
    expect(LISTING).toMatch(/\| Data collected \| Only when the player uses the online features:/);
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toContain("Identifiers > User ID");
    expect(LISTING).toContain("Gameplay Content");
    expect(LISTING).toContain("`android.permission.INTERNET` only");
    expect(LISTING).toContain("Settings > Account > Delete account");
    expect(LISTING).toContain("App Store 4+");
    expect(LISTING).not.toContain("Tide Tiles collects no data");
  });

  it("names the privacy and support URL paths and the pages exist", () => {
    expect(LISTING).toContain("`/arcade/tide-tiles/privacy`");
    expect(LISTING).toContain("`/arcade/tide-tiles/support`");
    for (const page of ["privacy", "support"]) {
      expect(existsSync(join(REPO_ROOT, "apps/web/app/arcade/[game]", page, "page.tsx"))).toBe(
        true,
      );
    }
    const games = readFileSync(join(REPO_ROOT, "apps/web/app/arcade/games.ts"), "utf8");
    expect(games).toContain(`id: "tide-tiles", name: "${GAME_TITLE}"`);
  });

  it("lists the owner follow-ups in open-questions.md", () => {
    expect(QUESTIONS).toMatch(/Confirm the store name/i);
    expect(QUESTIONS).toMatch(
      /Create the App Store Connect app record for `app\.w3dev\.tidetiles`/,
    );
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
