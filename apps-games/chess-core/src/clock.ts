import type { GameResultToken } from "./game";
import {
  BISHOP,
  type Color,
  KING,
  KNIGHT,
  opposite,
  type Position,
  pieceColor,
  pieceType,
  WHITE,
} from "./types";

export interface TimeControl {
  readonly baseMs: number;
  readonly incMs: number;
}

export interface ClockState {
  readonly control: TimeControl | null;
  readonly remaining: readonly [number, number];
  readonly turn: Color;
  readonly since: number | null;
  readonly flagged: Color | null;
}

export const MINUTE_MS = 60_000;
export const SECOND_MS = 1000;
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

export const sameTimeControl = (a: TimeControl | null, b: TimeControl | null): boolean =>
  a === null || b === null ? a === b : a.baseMs === b.baseMs && a.incMs === b.incMs;

export const isPresetControl = (control: TimeControl | null): boolean =>
  control !== null && TIME_PRESETS.some((preset) => sameTimeControl(preset, control));

export const timeControlKey = (control: TimeControl | null): string =>
  control === null ? "none" : `${control.baseMs / MINUTE_MS}+${control.incMs / SECOND_MS}`;

export const pgnTimeControl = (control: TimeControl | null): string =>
  control === null ? "-" : `${control.baseMs / SECOND_MS}+${control.incMs / SECOND_MS}`;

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

export const createClock = (control: TimeControl | null, turn: Color = WHITE): ClockState => ({
  control,
  remaining: control === null ? [0, 0] : [control.baseMs, control.baseMs],
  turn,
  since: null,
  flagged: null,
});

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

export const startClock = (control: TimeControl | null, turn: Color = WHITE, now = 0): ClockState =>
  resumeClock(createClock(control, turn), now);

export const pauseClock = (clock: ClockState, now: number): ClockState => {
  if (clock.control === null) return clock;
  const settled = settle(clock, now);
  return settled.since === null ? settled : { ...settled, since: null };
};

export const pressClock = (clock: ClockState, now: number): ClockState => {
  if (clock.control === null) return { ...clock, turn: opposite(clock.turn) };
  const settled = settle(clock, now);
  if (settled.flagged !== null) return { ...settled, since: null };
  const bonus = settled.remaining[settled.turn] + clock.control.incMs;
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

export const canDeliverMate = (position: Position, color: Color): boolean => {
  let minors = 0;
  let knights = 0;
  let opponentMaterial = false;
  const bishopColors = new Set<number>();
  for (let square = 0; square < 64; square++) {
    const piece = position.board[square] ?? 0;
    const type = pieceType(piece);
    if (piece === 0 || type === KING) continue;
    if (pieceColor(piece) !== color) {
      opponentMaterial = true;
    } else if (type === KNIGHT) {
      knights++;
      minors++;
    } else if (type === BISHOP) {
      bishopColors.add(((square >> 3) + (square & 7)) & 1);
      minors++;
    } else {
      return true;
    }
  }
  if (minors === 0) return false;
  if (opponentMaterial) return true;
  if (minors === 1) return false;
  return !(knights === 0 && bishopColors.size === 1);
};

export const flagResult = (position: Position, flagged: Color): GameResultToken => {
  const winner = opposite(flagged);
  if (!canDeliverMate(position, winner)) return "1/2-1/2";
  return winner === WHITE ? "1-0" : "0-1";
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
  return { control, remaining: [white, black], turn: side, since: null, flagged: out };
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
  control: TimeControl | null,
  termination?: string,
): string =>
  withPgnTags(pgn, {
    TimeControl: pgnTimeControl(control),
    ...(termination === undefined ? {} : { Termination: termination }),
  });
