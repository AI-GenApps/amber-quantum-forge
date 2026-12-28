import type { Course, PuttConfig, PuttView } from "@web-games/two-player-core/games/8-putt-shot";
import type { ComponentType } from "preact";
import type { Place, Pt } from "./frame";

/** What a game's own layers get to draw with. */
export interface LayerProps {
  readonly view: PuttView;
  readonly place: Place;
  readonly reduced: boolean;
}

export interface GizmoProps extends LayerProps {
  readonly seat: "p1" | "p2";
  /** The seat's own ball, as a picture point. */
  readonly ball: Pt;
  /** Picture points per seat pixel: the pull is measured in pixels, the picture is not. */
  readonly perPixel: number;
  /** The seat to move, playing, not a bot: the ring is live. */
  readonly live: boolean;
}

export interface BackdropProps {
  readonly course: Course;
  readonly reduced: boolean;
}

/** The words a game uses on its status line. */
export interface PuttWords {
  readonly aim: string;
  readonly armed: string;
  /** What the hud calls the score: "strokes" or "points". */
  readonly score: "strokes" | "points";
}

/**
 * What makes the three putt games differ in the view: the sky and ground art, the aiming gizmo and
 * the words. The seat itself (input, hud, balls, feel) is shared.
 */
export interface PuttSkin {
  /** Prefix for the css classes and test ids: the game's own namespace. */
  readonly name: string;
  readonly config: PuttConfig;
  readonly words: PuttWords;
  readonly Backdrop: ComponentType<BackdropProps>;
  readonly Course: ComponentType<LayerProps>;
  readonly Gizmo: ComponentType<GizmoProps>;
}
