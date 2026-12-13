import {
  MINUTE_MS,
  pgnTimeTags,
  SECOND_MS,
  type SplitTimeControl,
  sameTimeControl,
  settingFor,
  splitTimeControl,
  type TimeControl,
  type TimeSetting,
} from "./clock-setting";
import { BLACK, type Color, opposite, WHITE } from "./types";

export { canDeliverMate, flagResult } from "./clock-mate";
export type { SplitTimeControl, TimeControl, TimeSetting } from "./clock-setting";
export {
  isSplitControl,
  MINUTE_MS,
  pgnTimeControl,
  pgnTimeTags,
  SECOND_MS,
  sameTimeControl,
  sameTimeSetting,
  settingFor,
  splitTimeControl,
  timeControlKey,
} from "./clock-setting";

export interface ClockState {
  readonly control: TimeControl | null;
  readonly blackControl?: TimeControl;
  readonly remaining: readonly [number, number];
  readonly turn: Color;
  readonly since: number | null;
  readonly flagged: Color | null;
}

export const CUSTOM_MINUTES = { min: 1, max: 180 } as const;
export const CUSTOM_INCREMENT = { min: 0, max: 60 } as const;
export const LOW_TIME_MS = 20_000;
const MAX_STORED_MS = 24 * 3_600_000;

export const timeControl = (minutes: number, incrementSeconds: number): TimeControl => ({
  baseMs: minutes * MINUTE_MS,
  incMs: incrementSeconds * SECOND_MS,
});

export const TIME_PRESETS: readonly TimeControl[] = [
  timeControl(1, 0),
  timeControl(2, 1),
  timeControl(3, 2),
  timeControl(5, 0),
  timeControl(10, 0),
  timeControl(15, 10),
];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? Math.round(value) : min));

export const customTimeControl = (minutes: number, incrementSeconds: number): TimeControl =>
  timeControl(
    clamp(minutes, CUSTOM_MINUTES.min, CUSTOM_MINUTES.max),
    clamp(incrementSeconds, CUSTOM_INCREMENT.min, CUSTOM_INCREMENT.max),
  );

export const customSplitTimeControl = (
  whiteMinutes: number,
  whiteIncrementSeconds: number,
  blackMinutes: number,
  blackIncrementSeconds: number,
): TimeControl | SplitTimeControl =>
  splitTimeControl(
    customTimeControl(whiteMinutes, whiteIncrementSeconds),
    customTimeControl(blackMinutes, blackIncrementSeconds),
  );

export const isPresetControl = (control: TimeControl | null): boolean =>
  control !== null && TIME_PRESETS.some((preset) => sameTimeControl(preset, control));

export const readTimeControl = (value: unknown): TimeControl | null => {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  const { baseMs, incMs } = input;
  if (typeof baseMs !== "number" || typeof incMs !== "number") return null;
  if (!Number.isInteger(baseMs) || !Number.isInteger(incMs)) return null;
  if (baseMs < SECOND_MS || baseMs > MAX_STORED_MS || incMs < 0 || incMs > MAX_STORED_MS) {
    return null;
  }
  return { baseMs, incMs };
};

export const createClock = (setting: TimeSetting, turn: Color = WHITE): ClockState => {
  const white = settingFor(setting, WHITE);
  const black = settingFor(setting, BLACK);
  if (white === null || black === null) {
    return { control: null, remaining: [0, 0], turn, since: null, flagged: null };
  }
  return {
    control: white,
    ...(sameTimeControl(white, black) ? {} : { blackControl: black }),
    remaining: [white.baseMs, black.baseMs],
    turn,
    since: null,
    flagged: null,
  };
};

export const controlFor = (clock: ClockState, color: Color): TimeControl | null =>
  color === BLACK && clock.blackControl !== undefined ? clock.blackControl : clock.control;

export const clockSetting = (clock: ClockState): TimeSetting =>
  clock.control === null || clock.blackControl === undefined
    ? clock.control
    : { white: clock.control, black: clock.blackControl };

export const isRunning = (clock: ClockState): boolean => clock.since !== null;

const elapsed = (clock: ClockState, now: number): number =>
  clock.since === null ? 0 : Math.max(0, now - clock.since);

export const remainingMs = (clock: ClockState, color: Color, now: number): number => {
  if (clock.control === null) return Number.POSITIVE_INFINITY;
  if (clock.flagged === color) return 0;
  const base = clock.remaining[color];
  return Math.max(0, color === clock.turn ? base - elapsed(clock, now) : base);
};

export const flaggedColor = (clock: ClockState, now: number): Color | null => {
  if (clock.control === null) return null;
  if (clock.flagged !== null) return clock.flagged;
  return remainingMs(clock, clock.turn, now) <= 0 ? clock.turn : null;
};

const withRemaining = (clock: ClockState, color: Color, value: number): [number, number] =>
  color === WHITE ? [value, clock.remaining[1]] : [clock.remaining[0], value];

const settle = (clock: ClockState, now: number): ClockState => {
  if (clock.control === null || clock.flagged !== null) return clock;
  const left = remainingMs(clock, clock.turn, now);
  const since = clock.since === null ? null : now;
  return {
    ...clock,
    remaining: withRemaining(clock, clock.turn, left),
    since,
    flagged: left <= 0 ? clock.turn : null,
  };
};

export const resumeClock = (clock: ClockState, now: number): ClockState =>
  clock.control === null || clock.flagged !== null || clock.since !== null
    ? clock
    : { ...clock, since: now };

export const startClock = (setting: TimeSetting, turn: Color = WHITE, now = 0): ClockState =>
  resumeClock(createClock(setting, turn), now);

export const pauseClock = (clock: ClockState, now: number): ClockState => {
  if (clock.control === null) return clock;
  const settled = settle(clock, now);
  return settled.since === null ? settled : { ...settled, since: null };
};

export const pressClock = (clock: ClockState, now: number): ClockState => {
  if (clock.control === null) return { ...clock, turn: opposite(clock.turn) };
  const settled = settle(clock, now);
  if (settled.flagged !== null) return { ...settled, since: null };
  const bonus = settled.remaining[settled.turn] + (controlFor(clock, settled.turn)?.incMs ?? 0);
  return {
    ...settled,
    remaining: withRemaining(settled, settled.turn, bonus),
    turn: opposite(settled.turn),
  };
};

export const switchClock = (clock: ClockState, turn: Color, now: number): ClockState => {
  if (clock.control === null) return { ...clock, turn };
  const settled = settle(clock, now);
  return settled.flagged !== null ? { ...settled, since: null } : { ...settled, turn };
};

export const formatClock = (ms: number): string => {
  if (!Number.isFinite(ms)) return "";
  const safe = Math.max(0, ms);
  if (safe < 10_000) {
    const tenths = Math.min(99, Math.ceil(safe / 100));
    return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
  }
  const total = Math.ceil(safe / SECOND_MS);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number): string => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
};

export const spokenClock = (ms: number): string => {
  const total = Math.ceil(Math.max(0, ms) / SECOND_MS);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes} min ${seconds} s` : `${seconds} s`;
};

const readMs = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_STORED_MS
    ? Math.round(value)
    : null;

export const readClock = (value: unknown): ClockState | null => {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  const control = readTimeControl(input.control);
  const blackControl =
    input.blackControl === undefined ? undefined : readTimeControl(input.blackControl);
  if (blackControl === null) return null;
  const remaining = input.remaining;
  if (control === null || !Array.isArray(remaining) || remaining.length !== 2) return null;
  const white = readMs(remaining[0]);
  const black = readMs(remaining[1]);
  const { turn, flagged } = input;
  if (white === null || black === null) return null;
  if (turn !== 0 && turn !== 1) return null;
  if (flagged !== null && flagged !== 0 && flagged !== 1) return null;
  const side = turn as Color;
  const out = flagged as Color | null;
  if (out === null && (side === WHITE ? white : black) <= 0) return null;
  return {
    control,
    ...(blackControl === undefined ? {} : { blackControl }),
    remaining: [white, black],
    turn: side,
    since: null,
    flagged: out,
  };
};

export const readTimeSetting = (value: unknown): TimeSetting => {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  if ("white" in input || "black" in input) {
    const white = readTimeControl(input.white);
    const black = readTimeControl(input.black);
    return white === null || black === null ? null : splitTimeControl(white, black);
  }
  return readTimeControl(value);
};

export const withPgnTags = (pgn: string, tags: Readonly<Record<string, string>>): string => {
  const lines = pgn.split("\n");
  const at = lines.findIndex((line) => line.startsWith("[Result "));
  const extra = Object.entries(tags).map(
    ([name, value]) => `[${name} "${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`,
  );
  if (at < 0) return `${extra.join("\n")}\n${pgn}`;
  lines.splice(at + 1, 0, ...extra);
  return lines.join("\n");
};

export const withTimeControlTag = (
  pgn: string,
  setting: TimeSetting,
  termination?: string,
): string =>
  withPgnTags(pgn, {
    ...pgnTimeTags(setting),
    ...(termination === undefined ? {} : { Termination: termination }),
  });
