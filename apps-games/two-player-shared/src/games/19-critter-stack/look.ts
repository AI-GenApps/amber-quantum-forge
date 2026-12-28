import type { Seat } from "@web-games/two-player-core";
import type { HullId } from "@web-games/two-player-core/games/19-critter-stack";
import type { ComponentType } from "preact";
import { PALETTE } from "../../theme";

/** Seat 1 is coral and seat 2 blue, the same as the score badges in the centre strip. */
export const SEAT_COLOUR: Readonly<Record<Seat, string>> = {
  p1: PALETTE.coral,
  p2: "#4F9DFF",
};

export interface ArtProps {
  readonly hull: HullId;
  /** Unique per seat and game, so gradient ids never clash between the two regions. */
  readonly scope: string;
}

/** What makes Critter Stack and Wobble Stack look different: colours and how a hull is drawn. */
export interface StackLook {
  /** Used in test ids and class names: "critter" or "wobble". */
  readonly id: string;
  readonly name: string;
  /** Backdrop gradient, top to bottom, and the colour of the hills behind the platform. */
  readonly sky: readonly [string, string];
  readonly hills: string;
  readonly platform: string;
  readonly platformTop: string;
  readonly platformShade: string;
  /** The DROP button and the ink used for text on the backdrop. */
  readonly drop: string;
  readonly dropText: string;
  readonly ink: string;
  /** Gradients and the like the art needs, drawn once per seat. */
  readonly Defs?: ComponentType<{ scope: string }>;
  /** One hull at the origin, upright, in world units. */
  readonly Art: ComponentType<ArtProps>;
}
