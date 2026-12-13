import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CELL_COUNT,
  DIRECTIONS,
  MAX_TIER,
  TIER_NAMES,
  UNDO_LIMIT,
  WIN_TIER,
} from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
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

  it("lists three original name candidates with the working name first", () => {
    const row =
      /\| Name candidates \| 1\. \*\*(.+?)\*\* \(working name\), 2\. \*\*(.+?)\*\*, 3\. \*\*(.+?)\*\*/.exec(
        LISTING,
      );
    expect(row).not.toBeNull();
    const names = [row?.[1], row?.[2], row?.[3]] as string[];
    expect(names[0]).toBe(GAME_TITLE);
    expect(new Set(names).size).toBe(3);
    for (const name of names) {
      expect(name.length).toBeLessThanOrEqual(NAME_LIMIT);
      expect(name).not.toMatch(/2048|threes/i);
    }
  });

  it("lists the same package id as Capacitor and the Apple team", () => {
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.hexhive");
    expect(LISTING).toContain(`\`${id}\``);
    expect(LISTING).toContain("`54GU9HH6YU`");
  });

  it("uses clean keywords: comma separated, trimmed, lower case, no duplicates", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
    expect(words).not.toContain("2048");
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(CELL_COUNT).toBe(19);
    expect(long).toContain("Nineteen hexagonal cells");
    expect(DIRECTIONS).toHaveLength(6);
    expect(long).toContain("six directions");
    expect(MAX_TIER).toBe(14);
    expect(long).toContain("Fourteen tiers");
    expect(TIER_NAMES[WIN_TIER - 1]).toBe("Queen");
    expect(long).toContain("Make the Queen to win the hive");
    expect(UNDO_LIMIT).toBe(3);
    expect(long).toContain("up to three moves");
    expect(long).toContain("Q, W, E, A, S and D");
    expect(long).toContain("No ads, no sign-up");
    expect(long).toContain("Offline play never touches the internet");
    for (const name of TIER_NAMES) expect(long.toLowerCase()).toContain(name.toLowerCase());
    expect(copy["short-description"]).toContain("daily hive");
    expect(copy.promo).toContain("daily hive");
    expect(copy["whats-new"]).toContain("account deletion");
  });

  it("states the category, support and privacy paths", () => {
    expect(LISTING).toMatch(/primary Games, subgenre Puzzle/);
    expect(LISTING).toContain("Play: Games > Puzzle");
    expect(LISTING).toContain("/arcade/hex-hive/privacy");
    expect(LISTING).toContain("/arcade/hex-hive/support");
    for (const page of ["privacy", "support"]) {
      expect(existsSync(join(REPO_ROOT, "apps/web/app/arcade/[game]", page, "page.tsx"))).toBe(
        true,
      );
    }
  });

  it("keeps the privacy answers consistent with the online features that were built", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toMatch(/\| Data collected \| Only when the online features are used/);
    expect(LISTING).toContain("(1) an account id");
    expect(LISTING).toContain("(3) an optional display name");
    expect(LISTING).toContain("(4) game data: cloud save");
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toContain("Settings > Account > Delete account");
    expect(LISTING).toContain("Identifiers > User ID");
    expect(LISTING).toContain("Tracking: none");
    expect(LISTING).toContain("| Permissions | `android.permission.INTERNET` only");
    expect(LISTING).toContain("com.apple.developer.applesignin");
    expect(LISTING).not.toMatch(/collects no data/i);
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
    expect(LISTING).not.toMatch(/\bTBD\b/);
  });

  it("lists the owner follow-ups in open-questions.md", () => {
    const questions = readFileSync(join(KB_DIR, "open-questions.md"), "utf8");
    expect(questions).toMatch(/confirm (the )?store name/i);
    expect(questions).toContain("App Store Connect app record");
    expect(questions).toContain("app.w3dev.hexhive");
  });
});
