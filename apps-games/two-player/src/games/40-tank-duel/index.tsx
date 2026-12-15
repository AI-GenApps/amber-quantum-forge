import { tankDuelCore } from "@web-games/two-player-core/games/40-tank-duel";
import { defineGame } from "../../catalog";
import { TankSeat } from "./TankSeat";

/**
 * The one-stick fallback applies when the device reports fewer than 4 touch points; 0 means the
 * device does not say (a desktop browser), so the two sticks stay. Read when a match starts.
 */
export const wantsOneStick = (): boolean => {
  const points = typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints;
  return points > 0 && points < 4;
};

/**
 * Game 40, Tank Duel: the pure core and its split-screen seat view. The core turns the arena half
 * a turn for the top seat, so every seat draws the whole arena upright with its own tank at the
 * bottom; the arena is drawn per seat instead of in a shared Table layer (a Table sits under the
 * seats' opaque backgrounds).
 */
export const game = defineGame({
  core: tankDuelCore,
  Seat: TankSeat,
  get options() {
    return { oneStick: wantsOneStick() };
  },
});

export { TankSeat as Seat };
export default game;
