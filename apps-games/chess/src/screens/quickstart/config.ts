import {
  buildHandicapFen,
  CHESS960_COUNT,
  chess960Fen,
  isSplitControl,
  mulberry32,
  nextInt,
  parseSquare,
  START_FEN,
  settingFor,
  type TimeControl,
  type TimeSetting,
  WHITE,
} from "@web-games/chess-core";
import type { GameRoute } from "../../app/routes";
import {
  DEFAULT_NAMES,
  type HandicapRemoved,
  type LastGameConfig,
  type PassConfig,
} from "../../save/config-types";

/** A fresh Chess960 number for a quick start whose config says "random". */
export const randomChess960Id = (seed: number): number =>
  nextInt(mulberry32(seed >>> 0), CHESS960_COUNT);

/** The squares a saved handicap takes off the board. */
export const removedSquaresOf = (handicap: HandicapRemoved | undefined): Set<number> => {
  const squares = new Set<number>();
  for (const name of [...(handicap?.white ?? []), ...(handicap?.black ?? [])]) {
    const square = parseSquare(name);
    if (square !== null) squares.add(square);
  }
  return squares;
};

/** One clock for a game vs the computer: a per-side setting falls back to White's control. */
export const singleControlOf = (time: TimeSetting): TimeControl | null => settingFor(time, WHITE);

const passRouteOf = (config: LastGameConfig, seed: number): GameRoute => {
  const pass: PassConfig = config.pass ?? {
    names: DEFAULT_NAMES,
    flipAfterTurn: true,
    startMode: "standard",
  };
  const chess960Id =
    pass.startMode !== "chess960"
      ? undefined
      : typeof pass.chess960Id === "number"
        ? pass.chess960Id
        : randomChess960Id(seed);
  const startFen =
    pass.startMode === "handicap"
      ? buildHandicapFen(removedSquaresOf(pass.handicap))
      : chess960Id !== undefined
        ? chess960Fen(chess960Id)
        : START_FEN;
  const split = isSplitControl(config.time) ? config.time : undefined;
  return {
    mode: "pass",
    opponent: null,
    side: "white",
    resume: false,
    time: split === undefined ? singleControlOf(config.time) : null,
    quickStart: true,
    pass: {
      names: pass.names,
      startMode: pass.startMode,
      startFen,
      flipAfterTurn: pass.flipAfterTurn,
      chess960Id,
      perSideClock: split,
    },
  };
};

/**
 * The route that starts a new game exactly as the saved setup says (Quick start). A random side
 * stays random and a "random" Chess960 position is drawn fresh from the seed.
 */
export const routeOfConfig = (config: LastGameConfig, seed: number): GameRoute =>
  config.mode === "pass"
    ? passRouteOf(config, seed)
    : {
        mode: "ai",
        opponent: config.opponent ?? "pip",
        side: config.side,
        resume: false,
        time: singleControlOf(config.time),
        quickStart: true,
      };
