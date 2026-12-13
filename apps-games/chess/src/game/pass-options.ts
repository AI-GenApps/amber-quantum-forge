import { isSplitControl } from "@web-games/chess-core";
import type { PassRouteOptions } from "../app/routes";
import { DEFAULT_NAMES } from "../save/types";
import type { GameSetup } from "./view-types";

/** The Pass and Play options a rematch starts with: the same names, clocks and start position. */
export const passOptionsOf = (setup: GameSetup): PassRouteOptions => ({
  names: setup.names ?? DEFAULT_NAMES,
  startFen: setup.startFen,
  startMode: setup.startMode ?? "standard",
  flipAfterTurn: !setup.faceToFace,
  ...(setup.time !== null && isSplitControl(setup.time) ? { perSideClock: setup.time } : {}),
});
