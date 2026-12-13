import { CERTIFIED_SEEDS } from "./content/seeds";
import { addDays, dayNumber, formatDate, type UtcDate } from "./dates";
import { ARCHIVE_DAYS, DAILY_MIN_CERTIFIED } from "./economy";
import { fnv1a, mulberry32, shuffleInPlace } from "./rng";
import {
  type DealSpec,
  type GameOptions,
  klondikeOptions,
  optionsKey,
  spiderOptions,
  type VariantId,
} from "./types";

export const DAILY_GENERATOR = "sol-daily-1";

export const spiderDailySuits = (): 1 | 2 | 4 => {
  for (const suits of [4, 2] as const) {
    if ((CERTIFIED_SEEDS[`spider-s${suits}`]?.length ?? 0) >= DAILY_MIN_CERTIFIED) return suits;
  }
  return 1;
};

export const dailyOptions = (variant: VariantId): GameOptions => {
  if (variant === "klondike") return klondikeOptions(1);
  if (variant === "spider") return spiderOptions(spiderDailySuits());
  return { variant: "freecell" };
};

export interface DailyDeal {
  readonly date: string;
  readonly variant: VariantId;
  readonly key: string;
  readonly index: number;
  readonly deal: DealSpec;
}

const orders = new Map<string, readonly number[]>();

const permutation = (key: string, size: number): readonly number[] => {
  const id = `${key}|${size}`;
  const cached = orders.get(id);
  if (cached) return cached;
  const order = shuffleInPlace(
    Array.from({ length: size }, (_, index) => index),
    mulberry32(fnv1a(`${DAILY_GENERATOR}|${key}|${size}`)),
  );
  orders.set(id, order);
  return order;
};

export const dailyIndex = (key: string, size: number, date: UtcDate): number => {
  const day = dayNumber(date);
  const slot = ((day % size) + size) % size;
  return permutation(key, size)[slot] as number;
};

export const dailyDeal = (variant: VariantId, date: UtcDate): DailyDeal | null => {
  const options = dailyOptions(variant);
  const key = optionsKey(options);
  const seeds = CERTIFIED_SEEDS[key] ?? [];
  if (seeds.length === 0) return null;
  const index = dailyIndex(key, seeds.length, date);
  return {
    date: formatDate(date),
    variant,
    key,
    index,
    deal: { options, seed: seeds[index] as number },
  };
};

export const archiveDates = (today: UtcDate): UtcDate[] => {
  const dates: UtcDate[] = [];
  for (let back = 1; back <= ARCHIVE_DAYS; back++) dates.push(addDays(today, -back));
  return dates;
};
