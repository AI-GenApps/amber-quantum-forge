import {
  PUTT_SHOT_CONFIG,
  type PuttAction,
  type PuttView,
} from "@web-games/two-player-core/games/8-putt-shot";
import type { SeatProps } from "../../catalog";
import { PullGizmo } from "./PullGizmo";
import { PuttSeat } from "./PuttSeat";
import { SideLayer } from "./SideCourse";
import { Skyscape } from "./Skyscape";
import type { LayerProps, PuttSkin } from "./skin";

const SkinCourse = (props: LayerProps) => (
  <SideLayer {...props} reach={PUTT_SHOT_CONFIG.physics.cupReach} />
);

/** Putt Shot's look and words on the shared putt seat. */
export const PUTT_SHOT_SKIN: PuttSkin = {
  name: "putt",
  config: PUTT_SHOT_CONFIG,
  words: { aim: "Press the ball, pull back", armed: "Lift to hit", score: "strokes" },
  Backdrop: Skyscape,
  Course: SkinCourse,
  Gizmo: PullGizmo,
};

/** One seat of Putt Shot: the whole side-on course upright in this seat's frame. */
export function PuttShotSeat(props: SeatProps<PuttView, PuttAction>) {
  return <PuttSeat {...props} skin={PUTT_SHOT_SKIN} />;
}
