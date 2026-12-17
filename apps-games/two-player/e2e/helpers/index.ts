export { type ConsoleWatch, type ConsoleWatchOptions, watchConsole } from "./console";
export {
  openAndStart,
  openGame,
  type PlayMode,
  type StartOptions,
  slugOf,
  startGame,
  waitForPlaying,
} from "./game";
export { type MatchSnapshot, readMatch, type WaitOptions, waitForResult } from "./result";
export { runScript, type ScriptStep } from "./script";
export {
  CENTRE,
  centre,
  createTouchDevice,
  freshTouchId,
  type SeatId,
  type SeatSpot,
  seatPoint,
  type TouchDevice,
  type TouchPoint,
} from "./touch";
export { shot, VIEWPORT } from "./viewport";
