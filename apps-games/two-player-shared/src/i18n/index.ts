/** The languages players can choose. Game content such as quiz questions is separate and English. */
export type Language = "en" | "es" | "pt-BR";

/** Words in one language: single messages, lists, plural forms or small tables of them. */
export interface Words {
  readonly [key: string]: string | readonly string[] | Words;
}
/** What a translation file must contain: the same keys, with any text. */
export type Translation<T> = {
  readonly [K in keyof T]: NonNullable<T[K]> extends string ? string : Translation<T[K]>;
};
type Names<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Names<Rest> : never;
type Values<S> = { readonly [Name in Names<S>]: string | number };
export type TranslationFiles = (area: string) => Promise<object> | undefined;

interface Area {
  words: Record<string, unknown>;
  changed: (() => void) | undefined;
  english?: Record<string, unknown>;
}
const areas = new Map<string, Area>();
let pending: Promise<void>[] = [];
let files: TranslationFiles | undefined;

/** The language on screen now. */
export let language: Language = "en";

function replace(area: Area, words: Record<string, unknown>) {
  area.english ??= { ...area.words };
  for (const key in area.words) delete area.words[key];
  Object.assign(area.words, words);
  area.changed?.();
}
async function translate(name: string, area: Area) {
  const source = files;
  try {
    const words = await source?.(name);
    if (words && source === files) replace(area, { ...area.english, ...words });
  } catch (error) {
    console.warn("Using English for " + name, error);
  }
}

/**
 * Names one area of English text and returns it. `name` is the file's path below `src`, without
 * the extension; `<name>.es.ts` and `<name>.pt.ts` beside it hold the translations. Read the result
 * while rendering, never into a constant at the top of a module: its text changes with the language.
 */
export function messages<const T extends Words>(name: string, english: T, changed?: () => void): T {
  const area: Area = { words: english as Record<string, unknown>, changed };
  areas.set(name, area);
  if (files) pending.push(translate(name, area));
  return english;
}

/** Resolves once the text of every loaded area is in the active language. */
export const ready = (): Promise<unknown> => Promise.all(pending);

/** The saved choice, else the first device language we have, else English. */
export function pickLanguage(
  choice?: Language,
  device: readonly string[] = navigator.languages,
): Language {
  for (const tag of choice ? [choice] : device) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "en" || base === "es") return base;
    if (base === "pt") return "pt-BR";
  }
  return "en";
}

/** Switches every area, loaded now or later. Render again afterwards. */
export async function setLanguage(next: Language) {
  document.documentElement.lang = next;
  if (next === language) return ready();
  language = next;
  let source: TranslationFiles | undefined;
  try {
    if (next === "es") source = (await import("./es")).files;
    else if (next === "pt-BR") source = (await import("./pt")).files;
  } catch (error) {
    console.warn("Using English", error);
  }
  if (next !== language) return ready();
  files = source;
  for (const area of areas.values()) if (area.english) replace(area, area.english);
  pending = files ? [...areas].map(([name, area]) => translate(name, area)) : [];
  return ready();
}

/** Puts values into a message: `fill("Round {n}", { n: 2 })`. */
export const fill = <const S extends string>(text: S, values: Values<S>): string =>
  text.replace(/\{(\w+)\}/g, (_, name: string) =>
    String((values as Record<string, unknown>)[name]),
  );
