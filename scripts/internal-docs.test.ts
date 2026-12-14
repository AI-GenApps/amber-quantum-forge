import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { GAME_REGISTRY } from "./games/registry-games";

const docs = "docs-internal";
const read = (file: string) => readFileSync(file, "utf8");
const catalog = read(`${docs}/gaming/app-source-registry.md`);
const readme = read("README.md");
const pages = Array.from(new Bun.Glob("**/*.md").scanSync({ cwd: docs }));

test("the internal catalog and README cover the registered clients and ports", () => {
  const rows = catalog.split("\n").filter((line) => line.startsWith("| `"));
  expect(rows).toHaveLength(GAME_REGISTRY.length);
  for (const { id, publicTitle, paths, engine } of GAME_REGISTRY) {
    const row = rows.find((line) => line.startsWith(`| \`${id}\` |`));
    const runtime =
      engine === "flutter"
        ? "Flutter"
        : read(`${paths.app}/vite.config.ts`).match(/\bport:\s*(\d+)/)?.[1];
    expect(runtime, paths.app).toBeDefined();
    expect(row, id).toContain(
      `| ${publicTitle} | \`${paths.app}\` | \`${paths.rulesPackage}\` | ${runtime} | `,
    );
    expect(readme).toContain(`](${paths.app}/) | ${engine === "web" ? runtime : `\`${id}\``} |`);
    for (const path of [paths.app, paths.rulesPackage]) expect(existsSync(path), path).toBe(true);
  }
});

test("internal navigation covers every Markdown page once", () => {
  const { navigation } = JSON.parse(read(`${docs}/docs.json`));
  const entries: string[] = [];
  for (const tab of navigation.tabs) {
    entries.push(...(tab.pages ?? []));
    for (const group of tab.groups ?? []) entries.push(...group.pages);
    if (tab.openapi) expect(existsSync(resolve(docs, tab.openapi))).toBe(true);
  }
  expect(entries.map((entry) => `${entry}.md`).sort()).toEqual(pages.sort());
});

test("relative Markdown links point to existing files", () => {
  for (const file of ["README.md", ...pages.map((page) => `${docs}/${page}`)]) {
    const markdown = read(file).replace(/```.*?```/gs, "");
    for (const match of markdown.matchAll(/\]\(([^\s)#?]+)/g)) {
      const target = match[1];
      if (!target || /^(?:[a-z]+:|\/)/i.test(target)) continue;
      const path = resolve(dirname(file), decodeURIComponent(target));
      expect([path, `${path}.md`, `${path}.mdx`].some(existsSync), `${file} → ${target}`).toBe(
        true,
      );
    }
  }
});

test("root commands in the quick start and game reference exist", () => {
  const { scripts } = JSON.parse(read("package.json"));
  for (const text of [
    readme,
    read(`${docs}/gaming/commands.md`),
    read(`${docs}/setup/00-overview.md`),
  ]) {
    for (const match of text.matchAll(/bun run ([\w][\w:-]*)/g)) {
      const command = match[1];
      if (command && !["dev", "e2e"].includes(command)) expect(scripts).toHaveProperty(command);
    }
  }
});
