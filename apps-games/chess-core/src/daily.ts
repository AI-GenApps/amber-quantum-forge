import { CHAPTERS } from "./content/chapters";
import { PUZZLES } from "./content/puzzles";
import { transformFen, variantPuzzle } from "./content/symmetry";
import { type ChapterId, type PuzzleVariant, SYMMETRIES } from "./content/types";
import { fnv1a, mulberry32, nextInt } from "./rng";

export const DAILY_GENERATOR = "ch-daily-1";
export const DAILY_EPOCH = { year: 2024, month: 1, day: 1 } as const;
export const VARIANTS_PER_CHAPTER = 60;
export const ARCHIVE_DAYS = 30;

export interface LocalDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export const WEEKDAY_CHAPTERS: readonly ChapterId[] = [1, 2, 3, 2, 3, 4, 4];

const WEEKDAY_SLOTS: readonly number[] = [0, 0, 0, 1, 1, 0, 1];
const OCCURRENCES_PER_WEEK: Readonly<Record<ChapterId, number>> = { 1: 1, 2: 2, 3: 2, 4: 2 };

const daysFromCivil = (year: number, month: number, day: number): number => {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

const civilFromDays = (days: number): LocalDate => {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
};

const EPOCH_DAYS = daysFromCivil(DAILY_EPOCH.year, DAILY_EPOCH.month, DAILY_EPOCH.day);

export const dayNumber = (date: LocalDate): number =>
  daysFromCivil(date.year, date.month, date.day) - EPOCH_DAYS;

export const dateFromDayNumber = (day: number): LocalDate => civilFromDays(day + EPOCH_DAYS);

export const addDays = (date: LocalDate, delta: number): LocalDate =>
  dateFromDayNumber(dayNumber(date) + delta);

export const weekdayIndex = (date: LocalDate): number => {
  const day = dayNumber(date) % 7;
  return day < 0 ? day + 7 : day;
};

export const weekdayChapter = (date: LocalDate): ChapterId =>
  WEEKDAY_CHAPTERS[weekdayIndex(date)] as ChapterId;

export const formatDate = (date: LocalDate): string =>
  `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;

export const parseDate = (text: string): LocalDate | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const back = civilFromDays(daysFromCivil(date.year, date.month, date.day));
  return formatDate(back) === text ? date : null;
};

export const archiveDates = (today: LocalDate): LocalDate[] => {
  const dates: LocalDate[] = [];
  for (let back = 1; back <= ARCHIVE_DAYS; back++) dates.push(addDays(today, -back));
  return dates;
};

export const occurrenceIndex = (date: LocalDate): number => {
  const day = dayNumber(date);
  const chapter = weekdayChapter(date);
  const week = Math.floor(day / 7);
  return week * OCCURRENCES_PER_WEEK[chapter] + (WEEKDAY_SLOTS[weekdayIndex(date)] ?? 0);
};

const orders = new Map<string, readonly number[]>();

const rawOrder = (chapter: ChapterId, cycle: number): number[] => {
  const order = Array.from({ length: VARIANTS_PER_CHAPTER }, (_, index) => index);
  const rng = mulberry32(fnv1a(`${DAILY_GENERATOR}|${chapter}|${cycle}`));
  for (let i = order.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    const held = order[i] as number;
    order[i] = order[j] as number;
    order[j] = held;
  }
  return order;
};

export const cycleOrder = (chapter: ChapterId, cycle: number): readonly number[] => {
  const key = `${chapter}|${cycle}`;
  const cached = orders.get(key);
  if (cached) return cached;
  const order = rawOrder(chapter, cycle);
  const previousLast = rawOrder(chapter, cycle - 1)[VARIANTS_PER_CHAPTER - 1];
  if (order[0] === previousLast) {
    const held = order[0] as number;
    order[0] = order[1] as number;
    order[1] = held;
  }
  orders.set(key, order);
  return order;
};

export const variantIndexFor = (chapter: ChapterId, occurrence: number): number => {
  const cycle = Math.floor(occurrence / VARIANTS_PER_CHAPTER);
  const slot = occurrence - cycle * VARIANTS_PER_CHAPTER;
  return cycleOrder(chapter, cycle)[slot] as number;
};

export const chapterVariant = (chapter: ChapterId, variantIndex: number): PuzzleVariant => {
  const puzzles = PUZZLES.filter((puzzle) => puzzle.chapter === chapter);
  const base = puzzles[Math.floor(variantIndex / SYMMETRIES.length)];
  const symmetry = SYMMETRIES[variantIndex % SYMMETRIES.length];
  if (!base || !symmetry) throw new RangeError(`no variant ${variantIndex} in chapter ${chapter}`);
  const puzzle = variantPuzzle(base, symmetry);
  return {
    puzzleId: base.id,
    symmetry,
    chapter,
    fen: transformFen(base.fen, symmetry),
    side: puzzle.side,
    objective: base.objective,
    puzzle,
  };
};

export const dailyPuzzle = (date: LocalDate): PuzzleVariant => {
  const chapter = weekdayChapter(date);
  return chapterVariant(chapter, variantIndexFor(chapter, occurrenceIndex(date)));
};

export const dailyTheme = (date: LocalDate): string => {
  const variant = dailyPuzzle(date);
  const chapter = CHAPTERS.find((entry) => entry.id === variant.chapter);
  return `${chapter?.name ?? ""}: ${variant.puzzle.theme}`;
};
