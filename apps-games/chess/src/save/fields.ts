export type Obj = Readonly<Record<string, unknown>>;

export const isObject = (value: unknown): value is Obj =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const asObject = (value: unknown): Obj => (isObject(value) ? value : {});

export const readBool = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

export const readString = (value: unknown, fallback: string): string =>
  typeof value === "string" ? value : fallback;

export const readInt = (value: unknown, fallback: number, min = 0, max = 1_000_000_000): number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : fallback;

export const readPositive = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

export const readOneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T =>
  typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;

export const readIntList = (value: unknown, allowed: readonly number[]): number[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is number => allowed.includes(item as number)))]
    : [];

export const readStringList = (value: unknown, allowed: readonly string[]): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => allowed.includes(item as string)))]
    : [];

export const unionSorted = (a: readonly number[], b: readonly number[]): number[] =>
  [...new Set([...a, ...b])].sort((x, y) => x - y);
