import { fill, language } from ".";

type Forms = { readonly one: string; readonly other: string };

/** The device's own variant of the active language, so numbers and dates look local. */
const locale = (): string => {
  const base = language.slice(0, 2);
  const own = navigator.languages.find((tag) => tag.toLowerCase().split("-")[0] === base);
  return own ?? (base === "es" ? "es-419" : language);
};

/** Picks the plural form and fills in `{count}`: `plural(text.games, 3)` is "3 games". */
export const plural = <const F extends Forms>(
  forms: F,
  count: number,
  values?: Readonly<Record<string, string | number>>,
): string =>
  fill<string>(new Intl.PluralRules(language).select(count) === "one" ? forms.one : forms.other, {
    ...values,
    count,
  } as never);

export const number = (value: number): string => new Intl.NumberFormat(locale()).format(value);

export const date = (value: number | Date, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(locale(), options).format(value);

export const countryName = (code: string): string =>
  new Intl.DisplayNames([locale()], { type: "region" }).of(code) ?? code;

/** "Ana, Bo and Cy" in the active language. */
export const list = (names: readonly string[]): string =>
  new Intl.ListFormat(locale(), { type: "conjunction" }).format(names);
