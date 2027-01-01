import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ROOM_GAMES } from "../../two-player-shared/src/catalog";
import { popularTitle } from "../../two-player-shared/src/catalog/popular";
import {
  fill,
  type Language,
  pickLanguage,
  setLanguage,
  type Words,
} from "../../two-player-shared/src/i18n";
import { plural } from "../../two-player-shared/src/i18n/format";
import { rich } from "../../two-player-shared/src/i18n/rich";
import { homeText } from "../../two-player-shared/src/shell/messages/home";
import { searchGames } from "../../two-player-shared/src/shell/search";
import { sideText, turnText, winText } from "../../two-player-shared/src/shell/seats";
import { findEnglish, parse, roots, sources } from "../scripts/english";
import { click, mountApp, settle } from "./helpers";

/**
 * True only while text is still being moved: an area without a translation file is then allowed.
 * Set it to false once Spanish and Portuguese are complete, and leave it there.
 */
const MOVING = false;

const src = resolve("../two-player-shared/src");
const languages = ["es", "pt"] as const;
const walk = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(folder, entry.name)) : [join(folder, entry.name)],
  );
const files = walk(src).filter((path) => path.endsWith(".ts") && !path.includes("/i18n/"));
const translation = /\.(es|pt)\.ts$/;
const areaOf = (path: string) => relative(src, path).replace(/\.ts$/, "");
const english = files.filter(
  (path) => !/\.(es|pt|test)\.ts$/.test(path) && readFileSync(path, "utf8").includes("= messages("),
);

const names = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
/** Every difference between a translation and the English text, as readable lines. */
function differences(from: unknown, to: unknown, path: string): string[] {
  if (typeof from === "string") {
    if (typeof to !== "string" || !to.trim()) return [`${path}: needs text`];
    const [want, got] = [names(from), names(to)];
    return String(want) === String(got) ? [] : [`${path}: has ${got}, English has ${want}`];
  }
  if (typeof to !== "object" || to === null) return [`${path}: missing`];
  const [a, b] = [from as Words, to as Words];
  return [
    ...Object.keys(a).flatMap((key) =>
      key in b ? differences(a[key], b[key], `${path}.${key}`) : [`${path}.${key}: missing`],
    ),
    ...Object.keys(b)
      .filter((key) => !(key in a))
      .map((key) => `${path}.${key}: unknown`),
  ];
}

describe("translation files", () => {
  it("name their English area by its path", () => {
    for (const path of english)
      expect(
        [...readFileSync(path, "utf8").matchAll(/= messages\(\s*"([^"]+)"/g)].map((m) => m[1]),
      ).toEqual([path.endsWith("catalog/index.ts") ? "catalog/names" : areaOf(path)]);
  });

  it.each(languages)("%s has every message, no unknown ones, and the same values", async (code) => {
    const problems: string[] = [];
    const missing: string[] = [];
    for (const path of english) {
      if (path.endsWith("catalog/index.ts")) continue;
      const other = path.replace(/\.ts$/, `.${code}.ts`);
      if (!existsSync(other)) {
        missing.push(areaOf(path));
        continue;
      }
      const words = Object.values(await import(path)).filter((value) => typeof value === "object");
      const mine = (await import(other)).default;
      // A file may export helpers too; its text is the object that holds the same keys best.
      const score = (value: unknown) => differences(value, mine, "").length;
      const from = words.sort((a, b) => score(a) - score(b))[0];
      problems.push(...differences(from, mine, `${areaOf(path)}.${code}`));
    }
    const games = (await import(join(src, `catalog/names.${code}.ts`))).default;
    const slugs = Object.fromEntries(ROOM_GAMES.map((game) => [game.slug, game.name]));
    problems.push(...differences(slugs, games, `catalog/names.${code}`));
    expect(problems).toEqual([]);
    if (MOVING) console.log(`${code}: ${missing.length} areas wait for a translation`);
    else expect(missing).toEqual([]);
  });

  it("belong to an English file", () => {
    expect(
      files
        .filter((path) => translation.test(path) && !path.includes("catalog/names."))
        .filter((path) => !english.includes(path.replace(translation, ".ts"))),
    ).toEqual([]);
  });

  it("do not give two games the same name", async () => {
    for (const code of languages) {
      const games = Object.values((await import(join(src, `catalog/names.${code}.ts`))).default);
      expect(new Set(games).size).toBe(games.length);
    }
  });
});

describe("the code", () => {
  const all = roots.flatMap(sources);

  it("reads messages while rendering, never in a constant that keeps the first language", () => {
    const early: string[] = [];
    for (const path of all) {
      const file = parse(path);
      const text = new Set<string>();
      for (const node of file.statements)
        if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
          const from = (node.moduleSpecifier as ts.StringLiteral).text;
          const named = node.importClause?.namedBindings;
          if (
            /messages(\/|$)|\/(blurbs|types)$|\/catalog$/.test(from) &&
            named &&
            ts.isNamedImports(named)
          )
            for (const { name } of named.elements)
              if (/[tT]ext$/.test(name.text)) text.add(name.text);
        }
      const visit = (node: ts.Node): void => {
        if (ts.isFunctionLike(node) || ts.isTypeNode(node) || ts.isImportDeclaration(node)) return;
        if (ts.isIdentifier(node) && text.has(node.text))
          early.push(
            `${relative(src, path)}:${file.getLineAndCharacterOfPosition(node.pos).line + 1}`,
          );
        ts.forEachChild(node, visit);
      };
      if (text.size) visit(file);
    }
    expect(early).toEqual([]);
  });

  it("loads screens through the lazy that waits for translations", () => {
    expect(
      all.filter(
        (path) =>
          !path.endsWith("i18n/lazy.ts") &&
          /import \{[^}]*\blazy\b[^}]*\} from "preact\/compat"/.test(readFileSync(path, "utf8")),
      ),
    ).toEqual([]);
  });

  it("has no English left on screen", () => {
    // Codes and stored values the guesser takes for words, by file and text.
    const codes = [
      "CrabSeat.tsx cv-pips-{}",
      "CrabSeat.tsx cv-rival-pips-{}",
      "Online.tsx host.",
      "group.ts Player",
      "data.ts Player",
      "room.ts Player",
      "DiceBoards.tsx #9ca1ce",
      "DiceBoards.tsx #bbc1e4",
      "access.ts Bearer",
      "client.ts Bearer",
      "connect.ts Bearer",
      "ShowTv.tsx Bearer",
      "ShowTv.tsx /tv",
      "ShowTv.tsx ABC 234",
      "settings.ts English",
      "settings.ts Español",
      "settings.ts Português (Brasil)",
    ];
    const left = all
      .flatMap(findEnglish)
      .filter(({ file, text }) => !codes.includes(`${file.split("/").pop()} ${text.trim()}`));
    expect(left.map(({ file, line, text }) => `${file}:${line} ${text}`)).toEqual([]);
  });
});

describe("language choice", () => {
  afterEach(async () => {
    await setLanguage("en");
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it.each<[Language | undefined, string[], Language]>([
    [undefined, ["es-MX", "en"], "es"],
    [undefined, ["pt-PT"], "pt-BR"],
    [undefined, ["fr", "ja", "pt-BR", "en"], "pt-BR"],
    [undefined, ["en-IN", "es"], "en"],
    [undefined, ["fr"], "en"],
    [undefined, [], "en"],
    ["en", ["es"], "en"],
    ["es", ["en"], "es"],
  ])("with %s saved and %j on the device picks %s", (saved, device, expected) => {
    expect(pickLanguage(saved, device)).toBe(expected);
  });

  it("fills values, plurals and elements", async () => {
    expect(fill("{a} beats {b}, {a}!", { a: "$&", b: 2 })).toBe("$& beats 2, $&!");
    expect(plural(homeText.forTwo, 1)).toBe("1 game for 2");
    expect(rich("Tap {it} now", { it: 7 })).toEqual(["Tap ", 7, " now"]);
    await setLanguage("es");
    expect(plural(homeText.forTwo, 1)).toBe("1 juego para 2");
    expect(plural(homeText.forTwo, 3)).toBe("3 juegos para 2");
  });

  it("names sides, turns and countries in the language", async () => {
    await setLanguage("es");
    expect(document.documentElement.lang).toBe("es");
    expect(turnText("friend", "p1", "p2")).toBe("Turno de Azul");
    expect(turnText("bot", "p1", "p1")).toBe("Tu turno");
    expect(winText("bot", "p1")).toBe("Ganas");
    expect(sideText("friend", "p1", "tú", "de {name}")).toBe("de Rojo");
    // Only the name is filled here; the caller fills the rest.
    expect(sideText("friend", "p1", "tú", "{name}: {placed}/{total}")).toBe(
      "Rojo: {placed}/{total}",
    );
    expect(popularTitle("MX")).toBe("Popular en México");
    expect(popularTitle("GB")).toBe("Popular en el Reino Unido");
    await setLanguage("pt-BR");
    expect(popularTitle("BR")).toBe("Populares no Brasil");
    expect(popularTitle("AR")).toBe("Populares na Argentina");
    expect(popularTitle("US")).toBe("Populares nos Estados Unidos");
    await setLanguage("en");
    expect(popularTitle("US")).toBe("Popular in the United States");
  });

  it("finds games by the shown name, the English name and other names", async () => {
    await setLanguage("pt-BR");
    const found = (query: string) => searchGames(ROOM_GAMES, query)[0]?.name;
    for (const query of ["xadrez", "chess", "ajedrez", "xadres"])
      expect(found(query)).toBe("Xadrez");
    expect(found("sea battle")).toBe("Caça à Frota");
    await setLanguage("en");
    expect(found("xadrez")).toBe("Chess");
  });

  it("changes at once in Settings, keeps the choice and returns to automatic", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["pt-BR", "en"]);
    const app = await mountApp();
    const at = (id: string) => app.host.querySelector(`[data-testid='${id}']`);
    click(at("open-settings"));
    await settle();
    click(at("settings-language"));
    await settle();
    click(at("language-es"));
    await vi.waitFor(() => expect(app.host.querySelector("h1")?.textContent).toBe("Idioma"));
    expect(app.services.settings.get().language).toBe("es");
    expect(app.services.router.current.name).toBe("preference");
    click(at("language-auto"));
    // Pressed once the new text is on screen and the choice is saved.
    await vi.waitFor(() => expect(at("language-auto")?.getAttribute("aria-pressed")).toBe("true"));
    expect(document.documentElement.lang).toBe("pt-BR");
    click(at("settings-back"));
    await settle();
    expect(app.host.textContent).toContain("Automático · Português (Brasil)");
    click(at("settings-back"));
    await settle();
    expect(app.host.querySelector("[data-testid='tab-games']")?.textContent).toBe("Jogos");
  });
});
