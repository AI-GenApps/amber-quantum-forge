import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ARCHIVE_DAYS,
  CARD_BACKS,
  CARD_FACES,
  MEDALLIONS,
  TABLE_THEMES,
} from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { ONLINE_COPY } from "../../src/online/copy";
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

  it("keeps the app name within 30 characters and equal to brand.ts and the Capacitor name", () => {
    const row = /\| App name \(30 max\) \| \*\*(.+?)\*\*/.exec(LISTING);
    expect(row?.[1]).toBe(GAME_TITLE);
    expect(config).toContain(`appName: "${GAME_TITLE}"`);
    expect(GAME_TITLE.length).toBeLessThanOrEqual(30);
  });

  it("lists the same package id as Capacitor", () => {
    const id = /appId: "([^"]+)"/.exec(config)?.[1];
    expect(id).toBe("app.w3dev.solitaire");
    expect(LISTING).toContain(`\`${id}\``);
  });

  it("uses clean keywords: lower case, no duplicates, no app name or subtitle words", () => {
    const words = (copy.keywords ?? "").split(",");
    expect(words.every((word) => word === word.trim() && /^[a-z0-9 ]+$/.test(word))).toBe(true);
    expect(new Set(words).size).toBe(words.length);
    const banned = [GAME_TITLE, ...(copy.subtitle ?? "").split(/[ ,]+/)].map((w) =>
      w.toLowerCase(),
    );
    for (const word of words.flatMap((entry) => entry.split(" "))) {
      expect(banned, word).not.toContain(word);
    }
  });

  it("states claims the game satisfies", () => {
    const long = copy["long-description"] ?? "";
    expect(long).toContain("Klondike, Spider and FreeCell");
    expect(long).toContain("Klondike with draw 1 or draw 3");
    expect(long).toContain("Spider with 1, 2 or 4 suits");
    expect(long).toContain(`last ${ARCHIVE_DAYS} days`);
    expect(long).toContain(
      `medallions at ${MEDALLIONS.slice(0, -1)
        .map((m) => m.days)
        .join(", ")} and ${MEDALLIONS[MEDALLIONS.length - 1]?.days} days`,
    );
    expect(long).toContain(
      `${TABLE_THEMES.length} table themes, ${CARD_BACKS.length} card backs and ${CARD_FACES.length} card styles`,
    );
    expect(long).toContain("A weekly streak freeze forgives one missed day");
    expect(long).toContain("no ads and nothing to buy");
    expect(long).toContain("Offline play never touches the internet");
    expect(long).toContain("Hearthfold has no ads and no tracking");
    expect(long).toContain("Everything works with no internet");
    expect(long).toContain("delete your online account from inside the app");
    expect(copy["short-description"]).toContain("daily deals");
    expect(copy["short-description"]).toContain("offline");
    expect(copy.promo).toContain("No ads");
    expect(copy["whats-new"]).toContain("daily deals");
  });

  it("keeps the content rating and data safety answers consistent with the online layer", () => {
    expect(LISTING).toContain("| Ads, in-app purchases | None |");
    expect(LISTING).toContain("| Analytics or tracking | None.");
    expect(LISTING).toMatch(/\| Data collected \| Only when the player turns online features on:/);
    expect(LISTING).toContain("(1) an account id");
    expect(LISTING).toContain("(3) the display name the player types");
    expect(LISTING).toContain("Offline play collects nothing");
    expect(LISTING).toMatch(/\| Network access \| Used only by the optional online features/);
    expect(LISTING).toContain("| Permissions | `android.permission.INTERNET` only");
    expect(LISTING).toContain("There is no chat, no free text between players");
    expect(LISTING).toContain("Settings, Online account and cloud save, Delete account");
    expect(ONLINE_COPY.deleteButton).toBe("Delete account");
    expect(ONLINE_COPY.deleteBody).toContain("guest sign-in");
    expect(ONLINE_COPY.deleteBody).toContain("Apple or Google login is kept");
    expect(ONLINE_COPY.deleteBody).not.toContain("and sign-in from");
    expect(LISTING).not.toContain("collects no data");
  });

  it("names the privacy policy page, its route and the files they live in", () => {
    expect(LISTING).toContain("/solitaire/privacy");
    expect(LISTING).toContain("docs-public/legal/solitaire-privacy-policy.md");
    expect(existsSync(join(REPO_ROOT, "docs-public/legal/solitaire-privacy-policy.md"))).toBe(true);
    expect(existsSync(join(REPO_ROOT, "apps/web/app/solitaire/privacy/page.tsx"))).toBe(true);
    expect(existsSync(join(REPO_ROOT, "apps/web/app/solitaire/support/page.tsx"))).toBe(true);
  });

  it("matches the iOS privacy manifest and export compliance flag", () => {
    const manifest = readFileSync(join(APP_DIR, "ios/App/App/PrivacyInfo.xcprivacy"), "utf8");
    for (const type of ["UserID", "GameplayContent", "OtherUserContent", "ProductInteraction"]) {
      expect(manifest, type).toContain(`NSPrivacyCollectedDataType${type}`);
    }
    expect(LISTING).toContain("`ITSAppUsesNonExemptEncryption` is false");
  });

  it("leaves no unfinished marker inside the copy itself", () => {
    for (const [name, text] of Object.entries(copy)) {
      expect(text, name).not.toMatch(/\b(TODO|TBD|FIXME|lorem)\b/i);
    }
  });
});
