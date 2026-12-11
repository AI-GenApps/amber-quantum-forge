import { dayNumber, formatDate, type LocalDate, parseDate, weekdayIndex } from "../daily";
import { FREEZE_CAP, MEDALLIONS } from "../economy";

export interface StreakState {
  readonly current: number;
  readonly longest: number;
  readonly lastDay: string | null;
  readonly freezes: number;
  readonly freezeWeek: number | null;
  readonly medallions: readonly number[];
}

export type StreakEventKind =
  | "started"
  | "extended"
  | "reset"
  | "same-day"
  | "clock-back"
  | "archive";

export interface StreakEvent {
  readonly kind: StreakEventKind;
  readonly freezeUsed: boolean;
  readonly medallion: number | null;
}

export interface StreakUpdate {
  readonly state: StreakState;
  readonly event: StreakEvent;
}

export const emptyStreak = (): StreakState => ({
  current: 0,
  longest: 0,
  lastDay: null,
  freezes: 0,
  freezeWeek: null,
  medallions: [],
});

export const weekStart = (date: LocalDate): number => dayNumber(date) - weekdayIndex(date);

export const refreshFreeze = (state: StreakState, date: LocalDate): StreakState => {
  const start = weekStart(date);
  if (state.freezeWeek !== null && start <= state.freezeWeek) return state;
  return { ...state, freezes: Math.min(FREEZE_CAP, state.freezes + 1), freezeWeek: start };
};

export const freezeAvailable = (state: StreakState, date: LocalDate): boolean =>
  refreshFreeze(state, date).freezes > 0;

const lastDayNumber = (state: StreakState): number | null => {
  if (state.lastDay === null) return null;
  const parsed = parseDate(state.lastDay);
  return parsed === null ? null : dayNumber(parsed);
};

export const displayStreak = (state: StreakState, date: LocalDate): number => {
  const last = lastDayNumber(state);
  if (last === null || state.current <= 0) return 0;
  const gap = dayNumber(date) - last;
  if (gap <= 1) return state.current;
  if (gap === 2) return freezeAvailable(state, date) ? state.current : 0;
  return 0;
};

export const medallionsFor = (days: number): number[] =>
  MEDALLIONS.filter((medallion) => medallion.days <= days).map((medallion) => medallion.days);

export const nextMedallion = (state: StreakState): number | null =>
  MEDALLIONS.find((medallion) => medallion.days > state.current)?.days ?? null;

const award = (
  state: StreakState,
): { readonly medallions: readonly number[]; readonly top: number | null } => {
  const fresh = medallionsFor(state.current).filter((days) => !state.medallions.includes(days));
  if (fresh.length === 0) return { medallions: state.medallions, top: null };
  const merged = [...state.medallions, ...fresh].sort((a, b) => a - b);
  return { medallions: merged, top: fresh[fresh.length - 1] ?? null };
};

const settle = (
  base: StreakState,
  kind: StreakEventKind,
  current: number,
  freezeUsed: boolean,
  date: LocalDate,
): StreakUpdate => {
  const advanced: StreakState = {
    ...base,
    current,
    longest: Math.max(base.longest, current),
    lastDay: formatDate(date),
    freezes: freezeUsed ? base.freezes - 1 : base.freezes,
  };
  const awarded = award(advanced);
  return {
    state: { ...advanced, medallions: awarded.medallions },
    event: { kind, freezeUsed, medallion: awarded.top },
  };
};

const noChange = (state: StreakState, kind: StreakEventKind): StreakUpdate => ({
  state,
  event: { kind, freezeUsed: false, medallion: null },
});

export const recordDaily = (state: StreakState, date: LocalDate): StreakUpdate => {
  const base = refreshFreeze(state, date);
  const last = lastDayNumber(base);
  if (last === null || base.current <= 0) return settle(base, "started", 1, false, date);
  const gap = dayNumber(date) - last;
  if (gap === 0) return noChange(base, "same-day");
  if (gap < 0) return noChange(base, "clock-back");
  if (gap === 1) return settle(base, "extended", base.current + 1, false, date);
  if (gap === 2 && base.freezes > 0) return settle(base, "extended", base.current + 1, true, date);
  return settle(base, "reset", 1, false, date);
};

export const recordArchive = (state: StreakState): StreakUpdate => noChange(state, "archive");
