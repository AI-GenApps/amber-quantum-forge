/**
 * Lists visible English text that was never moved to a messages file.
 *
 *   bun run english                                   every file, as a count per folder
 *   bun run english ../two-player-shared/src/shell     one folder or file, line by line
 *
 * It guesses, so read what it prints. Put `// english: why` on the line, or the line above, for
 * text that is right as it is, such as the product name.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";

const games = resolve(import.meta.dirname, "../..");
export const roots = [
  "two-player-shared/src",
  "two-player/main.tsx",
  "two-player/recover.ts",
  "two-player/account",
  "two-player/tv",
  "two-player-mobile/src",
].map((path) => join(games, path));

const ignored =
  /\.test\.|\.d\.ts$|\.(es|pt)\.ts$|__tests__|\/sandbox\/|\/entries\/|\/catalog\/(rules|index)\.ts$|\/aliases\.ts$|\/brand\.ts$|theme-manifest|\/themes\/(?!provider|gallery)|Demo\.tsx$/;

export const sources = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => sources(join(path, name)))
    : /\.tsx?$/.test(path) && !ignored.test(path)
      ? [path]
      : [];

export const parse = (path: string) =>
  ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

/** Attributes and properties people read or hear. */
const spoken = /^(aria-label|alt|title|placeholder|label|detail|hint|text|summary|description)$/;
/** Words that are never for players: time zones, single ids. */
const code = /^\p{Lu}[\p{L}_]+\/|^&\w+;$/u;
const word = /\p{L}{2,}/u;
const sentence = /^["“(]?\p{Lu}\p{Ll}+|\p{L}[.!?…]$|\p{L}{2,} \p{L}{2,}.*[.!?…’]/u;

function visible(node: ts.Node, text: string): boolean {
  if (!word.test(text) || code.test(text)) return false;
  let likely = sentence.test(text);
  let child: ts.Node = node;
  for (let up = node.parent; up; child = up, up = up.parent) {
    if (
      ts.isImportDeclaration(up) ||
      ts.isExportDeclaration(up) ||
      ts.isTypeNode(up) ||
      ts.isThrowStatement(up) ||
      ts.isCaseClause(up) ||
      ts.isElementAccessExpression(up) ||
      (ts.isPropertyAssignment(up) && up.name === child)
    )
      return false;
    if (ts.isConditionalExpression(up) && up.condition === child) return false;
    if (ts.isBinaryExpression(up) && /^[!=]==?$|^in$/.test(up.operatorToken.getText()))
      return false;
    if (ts.isCallExpression(up) || ts.isNewExpression(up)) {
      const callee = up.expression.getText();
      if (
        /^(messages|import)$|Error$|^console\.|\.(has|includes|get|getItem|setItem|emit|querySelector\w*|closest|addEventListener|removeEventListener|matches|test|startsWith|endsWith|split)$/.test(
          callee,
        )
      )
        return false;
      if (/^[\w-]+$/.test(text) && !likely) return false;
    }
    if (ts.isPropertyAssignment(up) && spoken.test(up.name.getText()))
      likely ||= / /.test(text.trim());
    if (ts.isJsxAttribute(up)) return spoken.test(up.name.getText());
    if (ts.isJsxExpression(up) && !ts.isJsxAttribute(up.parent)) return true;
    if (ts.isFunctionLike(up)) break;
  }
  return likely;
}

export interface Found {
  file: string;
  line: number;
  text: string;
}
export function findEnglish(path: string): Found[] {
  const file = parse(path);
  const lines = file.text.split("\n");
  const found: Found[] = [];
  const add = (node: ts.Node, text: string) => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart());
    if ([lines[line], lines[line - 1]].some((l) => l?.includes("english:"))) return;
    found.push({
      file: relative(games, path),
      line: line + 1,
      text: text.trim().replace(/\s+/g, " "),
    });
  };
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) {
      if (word.test(node.text)) add(node, node.text);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (visible(node, node.text)) add(node, node.text);
    } else if (ts.isTemplateExpression(node)) {
      const text = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join("{}");
      if (visible(node, text)) add(node, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

if (process.argv[1] === import.meta.filename) {
  const given = process.argv.slice(2).map((path) => resolve(path));
  const found = (given.length ? given : roots).flatMap(sources).flatMap(findEnglish);
  if (given.length)
    for (const { file, line, text } of found) console.log(`${file}:${line}  ${text}`);
  else {
    const counts = new Map<string, number>();
    for (const { file } of found) {
      const folder = file
        .split("/")
        .slice(0, file.includes("/src/games/") ? 4 : 3)
        .join("/");
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
    for (const [folder, count] of counts) console.log(String(count).padStart(5), folder);
  }
  console.log(found.length, "possible English texts");
}
