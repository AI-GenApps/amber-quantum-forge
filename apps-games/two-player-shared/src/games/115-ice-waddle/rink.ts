import type { MatchMode } from "@web-games/two-player-core";
import type { BirdView, IceView, Vec } from "@web-games/two-player-core/games/115-ice-waddle";
import {
  OUT_TICKS,
  RINK_HEIGHT,
  RINK_WIDTH,
} from "@web-games/two-player-core/games/115-ice-waddle";
import { fill } from "../../i18n";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_DARK = { p1: "#c8402f", p2: "#2f74cc" } as const;

/** The drawing space in rink units: the rink and a margin of frozen shore around it. */
export const STAGE = { x: -8, y: -8, width: RINK_WIDTH + 16, height: RINK_HEIGHT + 16 } as const;
export const STAGE_BOX = `${STAGE.x} ${STAGE.y} ${STAGE.width} ${STAGE.height}`;
/** Pixels of drag for a full stick, as the rules say. */
export const STICK_RADIUS = 36;
const FISH_COLOURS = ["#9b6bff", "#2ec4b6", "#ffb347"] as const;
/** Steps a fallen bird takes to spin down the hole. */
const SINK_STEPS = 26;
/** Below this speed (units a second) a bird counts as standing still. */
const STILL_SPEED = 3;

export type Size = { readonly width: number; readonly height: number };

export const pixelsPerUnit = (size: Size): number =>
  Math.min(size.width / STAGE.width, size.height / STAGE.height);

/** A rink point as a pixel in the seat region, for sounds and particles. */
export const toPixels = (at: Vec, size: Size): Vec => {
  const scale = pixelsPerUnit(size);
  return {
    x: size.width / 2 + (at.x - RINK_WIDTH / 2) * scale,
    y: size.height / 2 + (at.y - RINK_HEIGHT / 2) * scale,
  };
};

export const speedOf = (bird: Pick<BirdView, "vx" | "vy">): number => Math.hypot(bird.vx, bird.vy);

/** Which way a bird faces in degrees (0 is up the screen): its heading, or the last one when it is still. */
export const headingOf = (bird: Pick<BirdView, "vx" | "vy">, previous: number): number =>
  speedOf(bird) < STILL_SPEED ? previous : (Math.atan2(bird.vx, -bird.vy) * 180) / Math.PI;

export type BirdMode = "walk" | "slide" | "stand" | "sunk" | "out";

/** What a bird is doing: walking while the finger is down, sliding when it lifted, or in the hole. */
export const modeOf = (bird: BirdView): BirdMode => {
  if (bird.out > 0) return OUT_TICKS - bird.out < SINK_STEPS ? "sunk" : "out";
  if (speedOf(bird) < STILL_SPEED) return "stand";
  return bird.held ? "walk" : "slide";
};

/** How far down the hole a bird has gone, 0 (just fell) to 1 (gone). */
export const sinkProgress = (bird: BirdView): number =>
  bird.out > 0 ? Math.min(1, (OUT_TICKS - bird.out) / SINK_STEPS) : 0;

/** The inside of a fish by position, so each keeps its colour while it waits. */
export const fishColour = (fish: Vec): string =>
  FISH_COLOURS[Math.abs(Math.round(fish.x * 7 + fish.y * 3)) % FISH_COLOURS.length] ?? "#9b6bff";

/** Pixels kept under the rink for the hint, so it never covers the ice. */
export const HINT_BAND = 36;

export type Tone = "idle" | "won" | "lost";

export const labelOf = (
  view: IceView,
  seat: "p1" | "p2",
  phase: string,
  isBot: boolean,
  mode: MatchMode = isBot ? "bot" : "friend",
): { text: string; tone: Tone } => {
  if (view.winner === seat) return { text: text.feast, tone: "won" };
  if (view.winner === "draw") return { text: text.even, tone: "idle" };
  if (view.winner !== null)
    return { text: fill(playText.gotThereFirst, { name: opponentName(mode, seat) }), tone: "lost" };
  if (phase === "countdown") return { text: playText.getReady, tone: "idle" };
  if (view.own.out > 0) return { text: text.inHole, tone: "lost" };
  return { text: isBot ? text.botWaddles : text.walk, tone: "idle" };
};
