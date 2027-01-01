import {
  type CastleView,
  FLIGHT_TICKS,
  LANE_LENGTH,
  POINTS_GOAL,
  RELOAD_TICKS,
  STEPS_PER_SECOND,
} from "@web-games/two-player-core/games/78-castle-smash";
import { fill } from "../../i18n";
import { playText } from "../messages/play";
import { text } from "./messages";

/** One seat's courtyard in SVG units: the rival's wall at the top, the seat's own wall and cannon at the bottom. */
export const STAGE = { width: 360, height: 430 } as const;
/** x of the lane's centre line and of the cannon. */
export const LANE_X = STAGE.width / 2;
/** y of the front of the seat's own wall (distance 0) and of the rival wall's edge (distance 380). */
export const WALL_Y = 364;
export const FAR_Y = 46;
export const CANNON_Y = 372;
export const MUZZLE_Y = 326;

const LANE_SCALE = (WALL_Y - FAR_Y) / LANE_LENGTH;

/** y of a lane distance: 0 at the seat's wall, 380 at the rival's. */
export const laneY = (dist: number): number => WALL_Y - dist * LANE_SCALE;

/** Length of a lane distance on the screen, for a splash radius. */
export const laneSpan = (dist: number): number => dist * LANE_SCALE;

/** Where the stage sits inside a seat region: uniform scale, centred. */
/** Pixels kept under the courtyard for the hint, so it never covers the own cannon. */
export const HINT_BAND = 44;

export const fitStage = ({
  width,
  height,
}: {
  readonly width: number;
  readonly height: number;
}): { scale: number; left: number; top: number } => {
  const scale = Math.max(0.01, Math.min(width / STAGE.width, height / STAGE.height));
  return {
    scale,
    left: (width - STAGE.width * scale) / 2,
    top: (height - STAGE.height * scale) / 2,
  };
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** How far a ball has flown, 0 at the muzzle to 1 on landing. */
export const flightShare = (eta: number): number => clamp01(1 - eta / FLIGHT_TICKS);

/** Share of the reload still to wait, 1 right after a shot and 0 when ready. */
export const reloadShare = (reload: number): number => clamp01(reload / RELOAD_TICKS);

/** The ball in the air: a position on the lane lifted by an arc, and a size that swells at the top. */
export const ballPose = (
  landing: number,
  eta: number,
): { x: number; y: number; r: number; shadowY: number } => {
  const share = flightShare(eta);
  const ground = MUZZLE_Y + (laneY(landing) - MUZZLE_Y) * share;
  const lift = Math.sin(Math.PI * share);
  return { x: LANE_X, y: ground - 46 * lift, r: 6 + 4 * lift, shadowY: ground };
};

/** Seconds on the guard clock as m:ss. */
export const clockText = (steps: number): string => {
  const seconds = Math.ceil(steps / STEPS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export type CastleState = "open" | "won" | "lost";

export const castleState = (view: CastleView): CastleState =>
  view.winner === null ? "open" : view.winner === view.you ? "won" : "lost";

/** Words on the wall under the cannon: what this seat should do right now. */
export const footLabel = (view: CastleView, countdown: boolean, isBot: boolean): string => {
  const state = castleState(view);
  if (state === "won") return text.cleared;
  if (state === "lost") return text.wallFell;
  if (countdown) return playText.getReady;
  if (isBot) return text.botFires;
  if (view.cannon.reload > 0) return text.reloading;
  if (view.cannon.held) return view.cannon.power >= 1 ? text.fullPower : text.liftToFire;
  return text.holdToCharge;
};

export const goalLabel = (view: CastleView): string =>
  view.suddenDeath ? playText.suddenDeath : fill(text.firstTo, { goal: POINTS_GOAL });
