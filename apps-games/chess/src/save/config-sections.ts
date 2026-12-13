import {
  CHESS960_COUNT,
  isHandicapRemovable,
  PERSONA_IDS,
  parseSquare,
  readTimeSetting,
  squareName,
} from "@web-games/chess-core";
import {
  DEFAULT_NAMES,
  type HandicapRemoved,
  type LastGameConfig,
  NAME_MAX,
  type PassConfig,
  type PlayerNames,
  SIDE_CHOICES,
  START_MODES,
  type StartMode,
} from "./config-types";
import { asObject, isObject, readBool, readInt, readOneOf } from "./fields";

const CONTROL_CHARS = /\p{Cc}/gu;

/** Trimmed, control characters dropped, at most 16 characters; empty falls back. */
export const readName = (value: unknown, fallback: string): string => {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(CONTROL_CHARS, " ").trim();
  const clamped = Array.from(cleaned).slice(0, NAME_MAX).join("").trim();
  return clamped === "" ? fallback : clamped;
};

export const readNames = (value: unknown): PlayerNames => {
  const list = Array.isArray(value) ? value : [];
  return [readName(list[0], DEFAULT_NAMES[0]), readName(list[1], DEFAULT_NAMES[1])];
};

export const readStartMode = (value: unknown): StartMode =>
  readOneOf(value, START_MODES, "standard");

const readSquares = (value: unknown, ranks: readonly number[]): string[] => {
  if (!Array.isArray(value)) return [];
  const squares = new Set<number>();
  for (const item of value) {
    const square = typeof item === "string" ? parseSquare(item) : null;
    if (square !== null && ranks.includes(square >> 3) && isHandicapRemovable(square)) {
      squares.add(square);
    }
  }
  return [...squares].sort((a, b) => a - b).map(squareName);
};

export const readHandicap = (value: unknown): HandicapRemoved => {
  const input = asObject(value);
  return { white: readSquares(input.white, [0, 1]), black: readSquares(input.black, [6, 7]) };
};

export const readChess960Id = (value: unknown): number | "random" => {
  const id = readInt(value, -1, 0, CHESS960_COUNT - 1);
  return id < 0 ? "random" : id;
};

export const readPassConfig = (value: unknown): PassConfig => {
  const input = asObject(value);
  const startMode = readStartMode(input.startMode);
  return {
    names: readNames(input.names),
    flipAfterTurn: readBool(input.flipAfterTurn, true),
    startMode,
    ...(startMode === "handicap" ? { handicap: readHandicap(input.handicap) } : {}),
    ...(startMode === "chess960" ? { chess960Id: readChess960Id(input.chess960Id) } : {}),
  };
};

export const readLastGameConfig = (value: unknown): LastGameConfig | null => {
  if (!isObject(value)) return null;
  const time = readTimeSetting(value.time);
  if (value.mode === "pass") {
    return {
      mode: "pass",
      opponent: null,
      side: readOneOf(value.side, SIDE_CHOICES, "white"),
      time,
      pass: readPassConfig(value.pass),
    };
  }
  if (value.mode !== "ai" || !(PERSONA_IDS as readonly unknown[]).includes(value.opponent)) {
    return null;
  }
  return {
    mode: "ai",
    opponent: value.opponent as LastGameConfig["opponent"],
    side: readOneOf(value.side, SIDE_CHOICES, "random"),
    time,
  };
};
