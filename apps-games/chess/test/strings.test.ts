import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { strings } from "../src/strings";

const SRC = join(import.meta.dirname, "../src");
const COPY_ATTRIBUTES = new Set([
  "aria-label",
  "title",
  "alt",
  "placeholder",
  "label",
  "aria-description",
]);
/**
 * Placeholder keys registered by the shared scaffolding (milestone M4) so the later
 * milestones can add to their own copy file without touching strings.ts. Each one is
 * exempt from the "used somewhere" check until its screen lands; delete the entry then.
 */
const PENDING_KEYS = new Set([
  "engine.evalBar.label",
  "crown.title",
  "training.title",
  "leaderboard.title",
  "quick.title",
  "passplay.flipAfterTurn",
]);
const HAS_LETTERS = /[A-Za-z]{2,}/;

const tsxFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });

const literalsOf = (code: string, file: string): string[] => {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) {
      const value = node.text.trim();
      if (HAS_LETTERS.test(value)) found.push(`text "${value}"`);
    } else if (
      ts.isJsxAttribute(node) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      const name = node.name.getText(source);
      if (COPY_ATTRIBUTES.has(name) && HAS_LETTERS.test(node.initializer.text)) {
        found.push(`attribute ${name}="${node.initializer.text}"`);
      }
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isStringLiteral(node.expression) ||
        ts.isNoSubstitutionTemplateLiteral(node.expression)) &&
      !ts.isJsxAttribute(node.parent)
    ) {
      if (HAS_LETTERS.test(node.expression.text))
        found.push(`expression "${node.expression.text}"`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

describe("string table", () => {
  it("has no hard-coded user-facing text in any tsx file", () => {
    const files = tsxFiles(SRC);
    expect(files.length).toBeGreaterThan(30);
    const offenders = files.flatMap((file) =>
      literalsOf(readFileSync(file, "utf8"), file).map(
        (hit) => `${file.slice(SRC.length)}: ${hit}`,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("detects literals when they are present (the scanner works)", () => {
    const code =
      'export const A = () => <p aria-label="Hello there" class="x">Plain words{" · "}{"more words"}</p>;';
    expect(literalsOf(code, "sample.tsx")).toEqual([
      'attribute aria-label="Hello there"',
      'text "Plain words"',
      'expression "more words"',
    ]);
    expect(
      literalsOf('export const B = () => <p>{t("home.play")} 12 {"·"}</p>;', "ok.tsx"),
    ).toEqual([]);
  });

  it("keeps every string non-empty and placeholders balanced", () => {
    const lookup = strings.t as unknown as (key: string) => string;
    const keys = strings.keys();
    expect(keys.length).toBeGreaterThan(250);
    for (const key of keys) {
      const text = lookup(key);
      expect(text.trim().length, key).toBeGreaterThan(0);
      expect((text.match(/\{/g) ?? []).length, key).toBe((text.match(/\}/g) ?? []).length);
    }
  });

  it("covers every dynamic key family", () => {
    for (const key of [
      "persona.pip",
      "persona.odette",
      "persona.ravi",
      "persona.ingrid",
      "persona.cordelia",
      "reason.checkmate",
      "reason.stalemate",
      "reason.threefold",
      "reason.fifty-move",
      "reason.insufficient-material",
      "reason.resign",
      "reason.agreed",
      "side.white",
      "side.black",
      "side.random",
      "history.win",
      "history.draw",
      "history.loss",
      "howto.board.title",
      "howto.special.body",
      "howto.ending.body",
      "howto.notation.body",
      "howto.puzzles.body",
      "howto.daily.body",
    ]) {
      expect(strings.has(key), key).toBe(true);
    }
  });

  it("registers the new copy files and only exempts keys that exist", () => {
    for (const key of PENDING_KEYS) expect(strings.has(key), key).toBe(true);
    for (const prefix of [
      "engine.",
      "crown.",
      "training.",
      "leaderboard.",
      "quick.",
      "passplay.",
    ]) {
      expect(
        strings.keys().some((key) => key.startsWith(prefix)),
        prefix,
      ).toBe(true);
    }
  });

  it("uses every key at least once in the source", () => {
    const text = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(ts|tsx)$/.test(file) && !file.startsWith("copy"))
      .map((file) => readFileSync(join(SRC, file), "utf8"))
      .join("\n");
    const dynamic = [
      /^persona\./,
      /^reason\./,
      /^side\./,
      /^history\.(win|draw|loss)$/,
      /^howto\.[a-z]+\.(title|body|caption)$/,
      /^about\.role\./,
      /^og\.notice\./,
      /^og\.fatal\./,
      /^oreason\./,
      /^phrase\./,
    ];
    const unused = strings
      .keys()
      .filter((key) => !PENDING_KEYS.has(key))
      .filter((key) => !dynamic.some((pattern) => pattern.test(key)))
      .filter((key) => !text.includes(`"${key}"`));
    expect(unused).toEqual([]);
  });
});
