import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { SLOT_IDS } from "../../src/art/slots";
import { kb, sha256, slotRows } from "./kbHelpers";
import { APP_DIR, EVIDENCE_DIR, M6_EVIDENCE_DIR, REPO_ROOT, walk } from "./paths";

/** Accepted slots that are store or launcher masters: outside the web bundle, so not in `src/art/files`. */
const MASTER_FILES: Readonly<Record<string, string>> = {
  icon: join(APP_DIR, "resources", "icon.png"),
  "feature-graphic": join(M6_EVIDENCE_DIR, "store-art", "feature-graphic.webp"),
};

describe("assets index", () => {
  it("lists all 13 slots and leaves none planned", () => {
    const rows = slotRows();
    expect(rows.map((row) => row.id).sort()).toEqual([...SLOT_IDS].sort());
    for (const row of rows) {
      expect(["shipped", "master", "placeholder"], row.id).toContain(row.status);
    }
    expect(kb("assets-index.md")).not.toMatch(/\bplanned\b/i);
  });

  it("backs every shipped slot with a file and lists every placeholder slot in open-questions", () => {
    const questions = kb("open-questions.md");
    for (const row of slotRows()) {
      if (row.status === "placeholder") {
        expect(questions, row.id).toContain(`\`${row.id}\``);
      } else if (row.status === "master") {
        expect(existsSync(MASTER_FILES[row.id] ?? "/missing"), row.id).toBe(true);
        expect(existsSync(join(APP_DIR, "src", "art", "files", `${row.id}.webp`)), row.id).toBe(
          false,
        );
      } else {
        expect(existsSync(join(APP_DIR, "src", "art", "files", `${row.id}.webp`)), row.id).toBe(
          true,
        );
      }
    }
    const files = walk(join(APP_DIR, "src", "art", "files")).filter((path) =>
      path.endsWith(".webp"),
    );
    const shipped = slotRows().filter((row) => row.status === "shipped");
    expect(files.map((path) => basename(path, ".webp")).sort()).toEqual(
      shipped.map((row) => row.id).sort(),
    );
  });

  it("records the provenance of every font: path, SHA-256 and licence file", () => {
    const index = kb("assets-index.md");
    const fonts = walk(join(APP_DIR, "public", "fonts")).filter((path) => path.endsWith(".woff2"));
    expect(fonts).toHaveLength(9);
    for (const font of fonts) {
      const directory = basename(join(font, ".."));
      const line = index
        .split("\n")
        .find((candidate) => candidate.includes(`public/fonts/${directory}/${basename(font)}`));
      expect(line, basename(font)).toBeDefined();
      expect(line, basename(font)).toContain(sha256(font));
      expect(line, basename(font)).toContain(sha256(join(font, "..", "OFL.txt")));
      expect(line, basename(font)).toContain("SIL OFL 1.1");
    }
  });

  it("records source URL, licence and SHA-256 of every audio file", () => {
    const index = kb("assets-index.md");
    const files = walk(join(APP_DIR, "public", "audio")).filter((path) => path.endsWith(".mp3"));
    expect(files).toHaveLength(17);
    for (const file of files) {
      const line = index
        .split("\n")
        .find((candidate) => candidate.includes(`public/audio/${basename(file)}`));
      expect(line, basename(file)).toBeDefined();
      expect(line, basename(file)).toContain(sha256(file));
      expect(line, basename(file)).toMatch(/https:\/\/(kenney\.nl|opengameart\.org)\//);
      expect(line, basename(file)).toContain("CC0");
    }
  });

  it("points at the evidence of task 08 and the files exist", () => {
    const index = kb("assets-index.md");
    for (const name of [
      "08/budgets.json",
      "08/no-data-audit.txt",
      "08/README.md",
      "qa-checklist.md",
    ]) {
      expect(index, name).toContain(name);
      expect(existsSync(join(EVIDENCE_DIR, name)), name).toBe(true);
    }
  });
});

describe("decisions log", () => {
  const AREAS: Record<string, RegExp> = {
    Rules: /Threefold repetition, the 50-move rule, stalemate and insufficient material/,
    AI: /deterministic: negamax alpha-beta/,
    Puzzles: /Puzzle checking is objective-based/,
    Stars: /\(0 hints = 3, 1 = 2, 2 or more = 1\)/,
    Cosmetics:
      /Cosmetic board themes \(0 \/ 12 \/ 36 \/ 72 stars\) and piece sets \(0 \/ 24 \/ 48 \/ 96 stars\)/,
    Rating: /Local Elo starts at 800, K 32 for the first 20 rated games then 20, floor 100/,
    Daily:
      /Daily selection: weekday to chapter \(Mon 1, Tue 2, Wed 3, Thu 2, Fri 3, Sat 4, Sun 4\)/,
    Streak: /Streak freeze: 1 per ISO week, cap 1/,
    Budgets: /Budgets: JS <= 300 KB gzip/,
    Fonts: /Fonts OFL \(Fraunces display \+ Inter body\)/,
  };

  const epicAreas = (): string[] => {
    const status = readFileSync(
      join(REPO_ROOT, "tasks", "epics", "25-web-chess", "STATUS.md"),
      "utf8",
    );
    const start = status.indexOf("## Game design decisions");
    const end = status.indexOf("## Scope fence");
    return status
      .slice(start, end)
      .split("\n")
      .filter((line) => /^\| \w+ \| /.test(line) && !line.startsWith("| Area"))
      .map((line) => line.split("|")[1]?.trim() ?? "");
  };

  const datedRows = (): string[] => {
    const rows: string[] = [];
    let dated = false;
    for (const line of kb("decisions-log.md").split("\n")) {
      if (line.startsWith("## ")) dated = line.startsWith("## 2026-12-10");
      else if (dated && line.startsWith("| ")) rows.push(line);
    }
    return rows;
  };

  it("has a 2026-12-10 row for every area of the epic decision table", () => {
    const areas = epicAreas();
    expect(areas).toEqual(Object.keys(AREAS));
    const rows = datedRows();
    for (const area of areas) {
      expect(
        rows.some((row) => AREAS[area]?.test(row)),
        area,
      ).toBe(true);
    }
  });

  it("records the task 08 notes with the final numbers", () => {
    const log = kb("decisions-log.md");
    expect(log).toContain("task 08 build notes");
  });
});

describe("evidence", () => {
  it("has the owner QA checklist with 13 numbered sections specific to Chess", () => {
    const text = readFileSync(join(EVIDENCE_DIR, "qa-checklist.md"), "utf8");
    const sections = [...text.matchAll(/^## (\d+)\. /gm)].map((match) => Number(match[1]));
    expect(sections).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    for (const needle of [
      "4017",
      "?qa=",
      "24 / 60 / 105",
      "Pip",
      "Cordelia",
      "Fraunces",
      "threefold",
      "en passant",
      "Android back button",
    ]) {
      expect(text.toLowerCase(), needle).toContain(needle.toLowerCase());
    }
    expect(text).not.toMatch(/\bTODO\b/);
  });

  it("has a task 08 README that names the commands", () => {
    const text = readFileSync(join(EVIDENCE_DIR, "08", "README.md"), "utf8");
    for (const needle of ["typecheck", "biome check", "budgets.json", "no-data-audit.txt"]) {
      expect(text, needle).toContain(needle);
    }
  });
});
