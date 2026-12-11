import { describe, expect, it } from "vitest";
import { BOOK_LINES } from "../src/content/books";
import { CHAPTERS } from "../src/content/chapters";
import { PUZZLES } from "../src/content/puzzles";
import { objectiveLabel } from "../src/content/types";
import { BLACK, WHITE } from "../src/types";
import { planText, tableRows } from "./helpers/content";

const plan = planText();
const clean = (cell: string): string => cell.replace(/`/g, "");

describe("content plan sync: puzzles", () => {
  const rows = tableRows(plan, /^c[1-4]-\d\d$/);

  it("lists 60 puzzle rows, 15 per chapter", () => {
    expect(rows).toHaveLength(60);
    for (const chapter of [1, 2, 3, 4]) {
      expect(rows.filter((row) => row[0]?.startsWith(`c${chapter}-`))).toHaveLength(15);
    }
  });

  it.each(rows)("%s matches its data entry", (...cells) => {
    const [id = "", title = "", ...rest] = cells;
    const puzzle = PUZZLES.find((entry) => entry.id === id);
    expect(puzzle, `puzzle ${id}`).toBeDefined();
    if (!puzzle) return;
    expect(puzzle.title).toBe(title);
    const chapter = Number(id[1]);
    const band = Number(rest[rest.length - 1]);
    const side = rest[rest.length - 2] === "W" ? WHITE : BLACK;
    expect(puzzle.band).toBe(band);
    expect(puzzle.side).toBe(side);
    expect(puzzle.chapter).toBe(chapter);
    if (chapter === 1) expect(objectiveLabel(puzzle.objective)).toBe("mate-in-1");
    if (chapter === 3) expect(objectiveLabel(puzzle.objective)).toBe("mate-in-2");
    if (chapter === 2) {
      expect(puzzle.theme).toBe(rest[0]);
      expect(puzzle.objective.type).toBe("win-material");
      expect(puzzle.objective.minGain).toBe(Number(rest[1]));
    } else if (chapter === 4) {
      const objective = clean(rest[0] ?? "");
      const [label = "", gain] = objective.split(" ");
      expect(objectiveLabel(puzzle.objective)).toBe(label);
      if (gain) expect(`(${puzzle.objective.minGain})`).toBe(gain);
      expect(puzzle.theme).toBe(rest[1]);
    } else {
      expect(puzzle.theme).toBe(rest[0]);
    }
  });

  it("has no puzzle outside the plan", () => {
    const ids = new Set(rows.map((row) => row[0]));
    expect(PUZZLES.every((puzzle) => ids.has(puzzle.id))).toBe(true);
    expect(PUZZLES).toHaveLength(60);
  });
});

describe("content plan sync: opening book", () => {
  const rows = tableRows(plan, /^[WB]\d{1,2}$/);

  it("lists the 20 lines", () => {
    expect(rows).toHaveLength(20);
  });

  it.each(rows)("%s matches the book data", (id = "", name = "", san = "") => {
    const line = BOOK_LINES.find((entry) => entry.id === id);
    expect(line?.name).toBe(name);
    expect(line?.san).toBe(san);
  });
});

describe("content plan sync: chapters", () => {
  it("matches names, blurbs and unlock stars", () => {
    const rows = tableRows(plan, /^[1-4]$/).filter((row) => row.length === 5);
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      const chapter = CHAPTERS.find((entry) => entry.id === Number(row[0]));
      expect(chapter?.name).toBe(row[1]);
      expect(chapter?.backdrop).toBe(clean(row[2] ?? ""));
      const unlock = row[4] === "open" ? 0 : Number((row[4] ?? "").replace(/\D/g, ""));
      expect(chapter?.unlockStars).toBe(unlock);
    }
  });

  it("keeps every blurb from the plan within 90 characters", () => {
    for (const chapter of CHAPTERS) {
      expect(plan).toContain(`- ${chapter.name}: "${chapter.blurb}"`);
      expect(chapter.blurb.length).toBeLessThanOrEqual(90);
    }
  });

  it("matches the unlock stars in the economy table", () => {
    expect(CHAPTERS.map((chapter) => chapter.unlockStars)).toEqual([0, 24, 60, 105]);
  });
});
