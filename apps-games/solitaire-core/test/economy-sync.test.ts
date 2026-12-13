import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARCHIVE_DAYS,
  CARD_BACKS,
  CARD_FACES,
  type Cosmetic,
  FREEZE_CAP,
  MEDALLIONS,
  STAR_RULES,
  TABLE_THEMES,
} from "../src/economy";
import { starsForWin } from "../src/progress/stars";

const DOC = readFileSync(
  join(import.meta.dirname, "..", "..", "..", ".agents", "games", "solitaire", "economy.md"),
  "utf8",
);

const rows = (kind: string): Map<string, number> => {
  const out = new Map<string, number>();
  for (const line of DOC.split("\n")) {
    const cells = line.split("|").map((cell) => cell.trim());
    if (cells[1] === kind) out.set((cells[2] ?? "").replace(/\s*\(.*\)\s*$/, ""), Number(cells[3]));
  }
  return out;
};

const matches = (kind: string, list: readonly Cosmetic[]): void => {
  const table = rows(kind);
  expect([...table.keys()].sort()).toEqual(list.map((entry) => entry.name).sort());
  for (const entry of list) expect(table.get(entry.name)).toBe(entry.stars);
};

describe("economy.md agrees with the code", () => {
  it("table themes", () => matches("Table theme", TABLE_THEMES));
  it("card backs", () => matches("Card back", CARD_BACKS));
  it("card faces", () => matches("Card face", CARD_FACES));

  it("star rules", () => {
    expect(DOC).toContain("| Win with 0 hints | 3 |");
    expect(DOC).toContain("| Win with 1 to 2 hints | 2 |");
    expect(DOC).toContain("| Win with 3 or more hints | 1 |");
    expect(starsForWin(0)).toBe(STAR_RULES.noHints);
    expect(starsForWin(2)).toBe(STAR_RULES.fewHints);
    expect(starsForWin(3)).toBe(STAR_RULES.manyHints);
  });

  it("medallions, freeze and archive", () => {
    for (const medallion of MEDALLIONS) {
      expect(DOC).toContain(`${medallion.days} (${medallion.name})`);
    }
    expect(DOC).toContain(`${ARCHIVE_DAYS}-day archive`);
    expect(DOC).toContain(`cap ${FREEZE_CAP}`);
  });
});
