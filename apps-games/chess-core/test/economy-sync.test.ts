import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PERSONAS } from "../src/ai/personas";
import { CHAPTERS } from "../src/content/chapters";
import { ARCHIVE_DAYS } from "../src/daily";
import {
  BOARD_THEMES,
  CHAPTER_UNLOCK_STARS,
  FREEZE_CAP,
  HISTORY_LIMIT,
  K_EARLY,
  K_EARLY_GAMES,
  K_LATER,
  MAX_STARS,
  MEDALLIONS,
  OPPONENT_RATINGS,
  PIECE_SETS,
  RATING_FLOOR,
  START_RATING,
} from "../src/economy";
import { starsFor } from "../src/progress/stars";

const ROOT = join(import.meta.dirname, "..", "..", "..", ".agents", "games", "chess");
const economy = readFileSync(join(ROOT, "economy.md"), "utf8");
const product = readFileSync(join(ROOT, "product.md"), "utf8");

const section = (text: string, heading: string): string => {
  const start = text.indexOf(`## ${heading}`);
  if (start < 0) throw new Error(`missing section ${heading}`);
  const next = text.indexOf("\n## ", start + 3);
  return text.slice(start, next < 0 ? undefined : next);
};

const rows = (text: string): string[][] =>
  text
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|[-| ]+\|$/.test(line))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .slice(1);

const numbers = (text: string): number[] => (text.match(/\d+/g) ?? []).map(Number);

describe("stars table", () => {
  const table = rows(section(economy, "Stars (puzzles)"));

  it("lists three outcomes that match starsFor", () => {
    expect(table).toHaveLength(3);
    expect(table.map((row) => Number(row[1]))).toEqual([3, 2, 1]);
    expect(starsFor(0)).toBe(Number(table[0]?.[1]));
    expect(starsFor(1)).toBe(Number(table[1]?.[1]));
    expect(starsFor(2)).toBe(Number(table[2]?.[1]));
    expect(starsFor(0, true)).toBe(Number(table[2]?.[1]));
  });

  it("states the 180 star maximum", () => {
    expect(economy).toContain(`**${MAX_STARS} stars**`);
    expect(MAX_STARS).toBe(180);
  });
});

describe("chapter unlock table", () => {
  const table = rows(section(economy, "Chapter unlocks"));

  it("matches the unlock constants and the chapter data", () => {
    expect(table).toHaveLength(4);
    for (const row of table) {
      const id = Number(row[0]) as 1 | 2 | 3 | 4;
      const stars = row[3] === "open" ? 0 : Number(row[3]);
      expect(CHAPTER_UNLOCK_STARS[id]).toBe(stars);
      expect(CHAPTERS.find((chapter) => chapter.id === id)?.unlockStars).toBe(stars);
      expect(CHAPTERS.find((chapter) => chapter.id === id)?.name).toBe(row[1]);
    }
  });
});

describe("cosmetics table", () => {
  const table = rows(section(economy, "Cosmetics (unlock with total stars, never sold)"));
  const clean = (name: string): string => name.replace(/ \(default\)/, "");

  it("matches every board theme and piece set threshold", () => {
    const boards = table.filter((row) => row[0] === "Board theme");
    const pieces = table.filter((row) => row[0] === "Piece set");
    expect(boards.map((row) => [clean(row[1] ?? ""), Number(row[2])])).toEqual(
      BOARD_THEMES.map((theme) => [theme.name, theme.stars]),
    );
    expect(pieces.map((row) => [clean(row[1] ?? ""), Number(row[2])])).toEqual(
      PIECE_SETS.map((set) => [set.name, set.stars]),
    );
  });
});

describe("rating table", () => {
  const table = rows(section(economy, "Local rating (Elo)"));
  const value = (label: string): string => table.find((row) => row[0] === label)?.[1] ?? "";

  it("matches the start rating, K schedule and floor", () => {
    expect(Number(value("Starting rating"))).toBe(START_RATING);
    expect(Number(value("Floor").split(" ")[0])).toBe(RATING_FLOOR);
    expect(numbers(value("K"))).toEqual([K_EARLY, K_EARLY_GAMES, K_LATER]);
  });

  it("matches the five opponent ratings and the persona strengths", () => {
    const listed = numbers(value("Opponent ratings"));
    expect(listed).toEqual([600, 1000, 1350, 1700, 2000]);
    expect(Object.values(OPPONENT_RATINGS)).toEqual(listed);
    for (const persona of PERSONAS) {
      expect(OPPONENT_RATINGS[persona.id]).toBe(persona.strength);
    }
  });

  it("names each opponent rating in the same order as the constants", () => {
    const text = value("Opponent ratings");
    const names = Object.keys(OPPONENT_RATINGS).map(
      (id) => id.charAt(0).toUpperCase() + id.slice(1),
    );
    let at = 0;
    for (const name of names) {
      const found = text.indexOf(name, at);
      expect(found).toBeGreaterThanOrEqual(at);
      at = found;
    }
  });
});

describe("streak table", () => {
  const table = rows(section(economy, "Daily streak"));
  const value = (label: string): string => table.find((row) => row[0] === label)?.[1] ?? "";

  it("matches the six medallion tiers and their pieces", () => {
    const pairs = [
      ...value("Streak medallions").matchAll(
        /(\d+) (?:days )?(Pawn|Knight|Bishop|Rook|Queen|King)/g,
      ),
    ];
    expect(pairs.map((pair) => [Number(pair[1]), pair[2]])).toEqual(
      MEDALLIONS.map((medallion) => [medallion.days, medallion.piece]),
    );
  });

  it("matches the freeze cap", () => {
    expect(value("Freeze")).toContain(`cap ${FREEZE_CAP} stored`);
    expect(value("Freeze")).toContain("1 per ISO week");
  });
});

describe("history and archive limits", () => {
  it("matches the 30 game history and 30 day archive in product.md", () => {
    expect(HISTORY_LIMIT).toBe(30);
    expect(ARCHIVE_DAYS).toBe(30);
    expect(product).toContain("last 30 finished games");
    expect(product).toContain("The 30 previous dates are playable");
  });
});
