import {
  type Color,
  customSplitTimeControl,
  type HandicapPreset,
  type SplitTimeControl,
  type TimeControl,
  timeControl,
} from "@web-games/chess-core";
import { useState } from "preact/hooks";
import type { PassRouteOptions } from "../../app/routes";
import { cleanNames } from "../../game/names";
import { DEFAULT_NAMES, type PlayerNames, type StartMode } from "../../save/config-types";
import {
  EMPTY_REMOVED,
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
  /** Everything the game route needs from the Pass and Play setup. */
  readonly routeOptions: (faceToFace: boolean) => {
    readonly time: TimeControl | null;
    readonly pass: PassRouteOptions;
  };
}

/** The Pass and Play half of the setup screen: names, clocks and the start position. */
export const usePassSetup = (seed: () => number): PassSetup => {
  const [rawNames, setRawNames] = useState<readonly [string, string]>(DEFAULT_NAMES);
  const [time, setTime] = useState<TimeControl | null>(DEFAULT_PASS_TIME);
  const [black, setBlack] = useState<TimeControl>(DEFAULT_PASS_TIME);
  const [separate, setSeparate] = useState(false);
  const [mode, setMode] = useState<StartMode>("standard");
  const [removed, setRemoved] = useState<RemovedSquares>(EMPTY_REMOVED);
  const [editing, setEditing] = useState(false);
  const [shuffles, setShuffles] = useState(0);
  const [chess960Id, setChess960Id] = useState(() => shuffledId(518, seed()));
  const names = cleanNames(rawNames);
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
    routeOptions: (faceToFace) => {
      const split: TimeControl | SplitTimeControl | null =
        separate && time !== null
          ? customSplitTimeControl(
              time.baseMs / 60_000,
              time.incMs / 1000,
              black.baseMs / 60_000,
              black.incMs / 1000,
            )
          : time;
      const perSide = split !== null && "white" in split ? split : undefined;
      return {
        time: perSide === undefined ? time : null,
        pass: {
          names,
          startMode: mode,
          startFen: startFenOf(mode, removed, chess960Id),
          flipAfterTurn: !faceToFace,
          ...(perSide === undefined ? {} : { perSideClock: perSide }),
          ...(mode === "chess960" ? { chess960Id } : {}),
        },
      };
    },
  };
};
