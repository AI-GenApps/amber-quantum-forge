import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ARCHIVE_DAYS,
  BOARD_THEMES,
  CHAPTER_UNLOCK_STARS,
  CHAPTERS,
  DAILY_GENERATOR,
  FREEZE_CAP,
  K_EARLY,
  K_EARLY_GAMES,
  K_LATER,
  MAX_STARS,
  MEDALLIONS,
  OPPONENT_RATINGS,
  PERSONAS,
  PIECE_SETS,
  PUZZLES,
  PUZZLES_PER_CHAPTER,
  RATING_FLOOR,
  START_RATING,
  starsFor,
  TOTAL_PUZZLES,
  VARIANTS_PER_CHAPTER,
  version,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { ART_SLOTS, SLOT_IDS } from "../../src/art/slots";
import { FILES, fact, kb, packageVersion, quickFacts, slotRows } from "./kbHelpers";
import { APP_DIR, BUDGETS, KB_DIR } from "./paths";

describe("knowledge base files", () => {
  it("has all eight files, each non-empty and free of TODO", () => {
    for (const name of FILES) {
      expect(existsSync(join(KB_DIR, name)), name).toBe(true);
      const text = kb(name);
      expect(text.length, name).toBeGreaterThan(500);
      expect(text, name).not.toMatch(/\bTODO\b/);
    }
  });

  it("links every file from the README index", () => {
    const readme = kb("README.md");
    for (const name of FILES.filter((file) => file !== "README.md")) {
      expect(readme, name).toContain(`](${name})`);
    }
  });
});

describe("README quick facts match the code constants", () => {
  it("puzzles: 60 in 4 chapters of 15", () => {
    expect(PUZZLES).toHaveLength(60);
    expect(TOTAL_PUZZLES).toBe(60);
    expect(PUZZLES_PER_CHAPTER * CHAPTERS.length).toBe(TOTAL_PUZZLES);
    expect(fact("Puzzles")).toContain(
      `${TOTAL_PUZZLES} in ${CHAPTERS.length} chapters of ${PUZZLES_PER_CHAPTER}: ${CHAPTERS.map((chapter) => chapter.name).join(", ")}`,
    );
  });

  it("chapter unlocks 24, 60 and 105 with a maximum of 180", () => {
    expect([2, 3, 4].map((id) => CHAPTER_UNLOCK_STARS[id as 2 | 3 | 4])).toEqual([24, 60, 105]);
    expect(MAX_STARS).toBe(180);
    expect(fact("Chapter unlocks")).toContain(
      `chapter 2 at ${CHAPTER_UNLOCK_STARS[2]} stars, chapter 3 at ${CHAPTER_UNLOCK_STARS[3]}, chapter 4 at ${CHAPTER_UNLOCK_STARS[4]} (maximum ${MAX_STARS})`,
    );
  });

  it("stars per hint count", () => {
    expect(fact("Stars")).toContain(
      `0 hints = ${starsFor(0)} stars, 1 hint = ${starsFor(1)}, 2 or more hints = ${starsFor(2)}`,
    );
  });

  it("daily: generator, 240 variants and the 30 day archive", () => {
    const variants = VARIANTS_PER_CHAPTER * CHAPTERS.length;
    expect(variants).toBe(240);
    expect(fact("Daily")).toContain(`${variants} variants`);
    expect(fact("Daily")).toContain(`generator \`${DAILY_GENERATOR}\``);
    expect(fact("Daily")).toContain(`${ARCHIVE_DAYS}-day archive`);
  });

  it("streak: one freeze per ISO week and the medallion days", () => {
    expect(FREEZE_CAP).toBe(1);
    expect(fact("Streak")).toContain(`${FREEZE_CAP} per ISO week (cap ${FREEZE_CAP})`);
    expect(fact("Streak")).toContain(
      `medallions at ${MEDALLIONS.map((medallion) => medallion.days).join(" / ")} days`,
    );
  });

  it("rating: start, K values and floor", () => {
    expect([START_RATING, K_EARLY, K_LATER, K_EARLY_GAMES, RATING_FLOOR]).toEqual([
      800, 32, 20, 20, 100,
    ]);
    expect(fact("Rating")).toContain(
      `start ${START_RATING}, K ${K_EARLY} for the first ${K_EARLY_GAMES} rated games then ${K_LATER}, floor ${RATING_FLOOR}`,
    );
  });

  it("cosmetics: 4 board themes and 4 piece sets with the thresholds in economy.md", () => {
    expect(BOARD_THEMES).toHaveLength(4);
    expect(PIECE_SETS).toHaveLength(4);
    expect(fact("Cosmetics")).toContain("4 board themes and 4 piece sets");
    const economy = kb("economy.md");
    for (const theme of BOARD_THEMES) {
      expect(economy).toMatch(
        new RegExp(`\\| Board theme \\| ${theme.name}[^|]* \\| ${theme.stars} \\|`),
      );
    }
    for (const set of PIECE_SETS) {
      expect(economy).toMatch(
        new RegExp(`\\| Piece set \\| ${set.name}[^|]* \\| ${set.stars} \\|`),
      );
    }
  });

  it("AI: the five personas and their display strengths", () => {
    expect(PERSONAS.map((persona) => persona.strength)).toEqual([600, 1000, 1350, 1700, 2000]);
    expect(Object.values(OPPONENT_RATINGS)).toEqual([600, 1000, 1350, 1700, 2000]);
    expect(fact("AI")).toContain(`${PERSONAS.map((persona) => persona.strength).join(" / ")}`);
    for (const persona of PERSONAS) {
      expect(fact("AI")).toContain(persona.id.charAt(0).toUpperCase() + persona.id.slice(1));
    }
  });

  it("art: 13 slots listed and the shipped and placeholder counts", () => {
    expect(SLOT_IDS).toHaveLength(13);
    expect(ART_SLOTS).toHaveLength(13);
    const rows = slotRows();
    const count = (status: string): number => rows.filter((row) => row.status === status).length;
    expect(fact("Art")).toContain(`${SLOT_IDS.length} slots`);
    expect(fact("Art")).toContain(`all ${SLOT_IDS.length} accepted`);
    expect(fact("Art")).toContain(`${count("shipped")} shipped as WebP`);
    expect(fact("Art")).toContain(
      "`icon` and `feature-graphic` kept as store and launcher masters",
    );
    expect(count("placeholder")).toBe(0);
    expect(count("master")).toBe(2);
    expect(fact("Art")).toContain("none placeholder");
  });

  it("budgets", () => {
    const budgets = fact("Budgets");
    expect(budgets).toContain(
      `JS bundle <= ${BUDGETS.jsGzipBytes / 1024} KB gzip including Firebase auth`,
    );
    expect(budgets).toContain(
      `art <= ${BUDGETS.artBytes / 1024 / 1024} MB, audio <= ${BUDGETS.audioBytes / 1024 / 1024} MB, each woff2 <= ${BUDGETS.fontBytes / 1024} KB`,
    );
  });

  it("stack versions, core version, Capacitor ids and the dev port", () => {
    const stack = fact("Stack");
    expect(stack).toContain(`TypeScript ${packageVersion("typescript")}`);
    expect(stack).toContain(`Preact ${packageVersion("preact")}`);
    expect(stack).toContain(`Vite ${packageVersion("vite")}`);
    expect(stack).toContain(`Vitest ${packageVersion("vitest")}`);
    expect(stack).toContain(`Capacitor ${packageVersion("@capacitor/core")}`);
    expect(fact("Engine core")).toContain(`\`chess-core\` ${version}`);
    const config = readFileSync(join(APP_DIR, "capacitor.config.ts"), "utf8");
    const appId = /appId: "([^"]+)"/.exec(config)?.[1];
    const appName = /appName: "([^"]+)"/.exec(config)?.[1];
    expect(fact("Capacitor")).toContain(`appId \`${appId}\``);
    expect(fact("Capacitor")).toContain(`appName \`${appName}\``);
    const vite = readFileSync(join(APP_DIR, "vite.config.ts"), "utf8");
    expect(fact("Capacitor")).toContain(`dev port ${/port: (\d+)/.exec(vite)?.[1]}`);
  });

  it("fonts and audio", () => {
    expect(fact("Fonts")).toContain("Cinzel");
    expect(fact("Fonts")).toContain("JetBrains Mono");
    expect(fact("Fonts")).toContain("Inter");
    for (const family of ["Fraunces", "Space Grotesk", "Newsreader", "IBM Plex Mono"]) {
      expect(fact("Fonts")).toContain(family);
    }
    expect(fact("Audio")).toContain("CC0");
  });

  it("the status line reports epic 26 M0 to M6 and epic 25 tasks 00 to 08", () => {
    const status = [...quickFacts()].find(([label]) => label.startsWith("Status"));
    expect(status?.[1]).toMatch(/Epic 26 M0 to M6 built/);
    expect(status?.[1]).toMatch(/tasks 00 to 08 built/);
  });
});
