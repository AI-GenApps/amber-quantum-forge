export interface UtcDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export const DAILY_EPOCH: UtcDate = { year: 2024, month: 1, day: 1 };
const MS_PER_DAY = 86400000;

const daysFromCivil = (year: number, month: number, day: number): number => {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

const civilFromDays = (days: number): UtcDate => {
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

export const dayNumber = (date: UtcDate): number =>
  daysFromCivil(date.year, date.month, date.day) - EPOCH_DAYS;

export const dateFromDayNumber = (day: number): UtcDate => civilFromDays(day + EPOCH_DAYS);

export const dateFromUtcMs = (ms: number): UtcDate => civilFromDays(Math.floor(ms / MS_PER_DAY));

export const addDays = (date: UtcDate, delta: number): UtcDate =>
  dateFromDayNumber(dayNumber(date) + delta);

export const weekdayIndex = (date: UtcDate): number => {
  const day = dayNumber(date) % 7;
  return day < 0 ? day + 7 : day;
};

export const formatDate = (date: UtcDate): string =>
  `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;

export const parseDate = (text: string): UtcDate | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const back = civilFromDays(daysFromCivil(date.year, date.month, date.day));
  return formatDate(back) === text ? date : null;
};
