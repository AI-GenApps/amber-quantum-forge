import {
  type Color,
  customSplitTimeControl,
  type HandicapPreset,
  isSplitControl,
  type TimeControl,
  type TimeSetting,
  timeControl,
} from "@web-games/chess-core";
import { useState } from "preact/hooks";
import type { PassRouteOptions } from "../../app/routes";
import { cleanNames } from "../../game/names";
import {
  DEFAULT_NAMES,
  type LastGameConfig,
  type PlayerNames,
  type StartMode,
} from "../../save/config-types";
import { removedSquaresOf, singleControlOf } from "../quickstart/config";
import {
  EMPTY_REMOVED,
  handicapOf,
  type RemovedSquares,
  shuffledId,
  startFenOf,
  togglePreset,
  toggleSquare,
} from "./setup-state";

const DEFAULT_PASS_TIME: TimeControl = timeControl(10, 0);

export interface PassSetup {
  readonly rawNames: readonly [string, string];
  /** The names the game would start with right now. */
  readonly names: PlayerNames;
  readonly setRawName: (index: 0 | 1, value: string) => void;
  readonly tidyNames: () => void;
  readonly time: TimeControl | null;
  readonly setTime: (value: TimeControl | null) => void;
  readonly black: TimeControl;
  readonly setBlack: (value: TimeControl) => void;
  readonly separate: boolean;
  readonly setSeparate: (value: boolean) => void;
  readonly mode: StartMode;
  readonly setMode: (mode: StartMode) => void;
  readonly removed: RemovedSquares;
  readonly applyPreset: (preset: HandicapPreset, color: Color) => void;
  readonly tapSquare: (square: number) => void;
  readonly resetRemoved: () => void;
  readonly editing: boolean;
  readonly setEditing: (value: boolean) => void;
  readonly chess960Id: number;
  readonly shuffle: () => void;
  /** What Quick start remembers of this setup. A Chess960 start is saved as "random": every quick start shuffles. */
  readonly config: (flipAfterTurn: boolean) => LastGameConfig;
  /** Everything the game route needs from the Pass and Play setup. */
  readonly routeOptions: (flipAfterTurn: boolean) => {
    readonly time: TimeControl | null;
    readonly pass: PassRouteOptions;
  };
}

/**
 * The Pass and Play half of the setup screen: names, clocks and the start position.
 * `prefill` (the last Pass and Play game) chooses everything the player chose last time.
 */
export const usePassSetup = (seed: () => number, prefill?: LastGameConfig): PassSetup => {
  const last = prefill?.mode === "pass" ? prefill : undefined;
  const split = last !== undefined && isSplitControl(last.time) ? last.time : null;
  const [rawNames, setRawNames] = useState<readonly [string, string]>(
    last?.pass?.names ?? DEFAULT_NAMES,
  );
  const [time, setTime] = useState<TimeControl | null>(
    last === undefined ? DEFAULT_PASS_TIME : singleControlOf(last.time),
  );
  const [black, setBlack] = useState<TimeControl>(split?.black ?? DEFAULT_PASS_TIME);
  const [separate, setSeparate] = useState(split !== null);
  const [mode, setMode] = useState<StartMode>(last?.pass?.startMode ?? "standard");
  const [removed, setRemoved] = useState<RemovedSquares>(() =>
    last?.pass?.startMode === "handicap" ? removedSquaresOf(last.pass.handicap) : EMPTY_REMOVED,
  );
  const [editing, setEditing] = useState(false);
  const [shuffles, setShuffles] = useState(0);
  const [chess960Id, setChess960Id] = useState(() => {
    const saved = last?.pass?.chess960Id;
    return typeof saved === "number" ? saved : shuffledId(518, seed());
  });
  const names = cleanNames(rawNames);
  const timeSetting = (): TimeSetting => {
    if (!separate || time === null) return time;
    return customSplitTimeControl(
      time.baseMs / 60_000,
      time.incMs / 1000,
      black.baseMs / 60_000,
      black.incMs / 1000,
    );
  };
  return {
    rawNames,
    names,
    setRawName: (index, value) =>
      setRawNames(index === 0 ? [value, rawNames[1]] : [rawNames[0], value]),
    tidyNames: () => setRawNames(cleanNames(rawNames)),
    time,
    setTime,
    black,
    setBlack,
    separate,
    setSeparate,
    mode,
    setMode,
    removed,
    applyPreset: (preset, color) => setRemoved(togglePreset(removed, preset, color)),
    tapSquare: (square) => setRemoved(toggleSquare(removed, square)),
    resetRemoved: () => setRemoved(EMPTY_REMOVED),
    editing,
    setEditing,
    chess960Id,
    shuffle: () => {
      setShuffles(shuffles + 1);
      setChess960Id(shuffledId(chess960Id, seed() + shuffles * 7919));
    },
    config: (flipAfterTurn) => ({
      mode: "pass",
      opponent: null,
      side: "white",
      time: timeSetting(),
      pass: {
        names,
        flipAfterTurn,
        startMode: mode,
        ...(mode === "handicap" ? { handicap: handicapOf(removed) } : {}),
        ...(mode === "chess960" ? { chess960Id: "random" as const } : {}),
      },
    }),
    routeOptions: (flipAfterTurn) => {
      const setting = timeSetting();
      const perSide = isSplitControl(setting) ? setting : undefined;
      return {
        time: perSide === undefined ? time : null,
        pass: {
          names,
          startMode: mode,
          startFen: startFenOf(mode, removed, chess960Id),
          flipAfterTurn,
          ...(perSide === undefined ? {} : { perSideClock: perSide }),
          ...(mode === "chess960" ? { chess960Id } : {}),
        },
      };
    },
  };
};
