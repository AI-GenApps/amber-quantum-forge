import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../src/brand";
import { KB_DIR, REPO_ROOT } from "./paths";

const FILES = [
  "README.md",
  "product.md",
  "economy.md",
  "art-direction.md",
  "assets-index.md",
  "store-listing.md",
  "decisions-log.md",
  "open-questions.md",
] as const;

const read = (name: string): string => readFileSync(join(KB_DIR, name), "utf8");

describe("solitaire knowledge base", () => {
  it("has every file and links each one from the README", () => {
    const readme = read("README.md");
    for (const file of FILES) {
      expect(existsSync(join(KB_DIR, file)), file).toBe(true);
      if (file !== "README.md") expect(readme, file).toContain(`](${file})`);
    }
  });

  it("names the working brand from brand.ts and keeps the three candidates logged", () => {
    expect(read("README.md")).toContain(`**${GAME_TITLE}**`);
    const decisions = read("decisions-log.md");
    const questions = read("open-questions.md");
    for (const name of ["Hearthfold", "Plumeline", "Tidewell"]) {
      expect(decisions, name).toContain(name);
      expect(questions, name).toContain(name);
    }
  });

  it("records the M6 decisions and the open questions an owner must act on", () => {
    const decisions = read("decisions-log.md");
    for (const id of ["M6-1", "M6-2", "M6-6", "M6-7"]) expect(decisions, id).toContain(`| ${id} |`);
    const questions = read("open-questions.md");
    expect(questions).toContain("| Q1 | **Brand name confirmation.**");
    expect(questions).toContain("Apply migration `0015_solitaire_online.sql` on deploy");
    expect(questions).toContain("Store accounts and native credentials");
  });

  it("points at the epic, the developer guide and the owner checklist that exist", () => {
    for (const path of [
      "tasks/epics/28-web-solitaire/STATUS.md",
      "tasks/epics/28-web-solitaire/M6-owner-qa.md",
      "docs-internal/gaming/solitaire.md",
      "docs-internal/architecture/solitaire-online.md",
    ]) {
      expect(existsSync(join(REPO_ROOT, path)), path).toBe(true);
    }
  });

  it("has no unfinished marker in the store listing", () => {
    expect(read("store-listing.md")).not.toMatch(/\b(TBD in M6|skeleton)\b/i);
  });
});
