import {
  POWER_KICK_CONFIG,
  type PuttAction,
  type PuttView,
} from "@web-games/two-player-core/games/100-power-kick-golf";
import type { SeatProps } from "../../catalog";
import { PuttSeat } from "../8-putt-shot/PuttSeat";
import { SideLayer } from "../8-putt-shot/SideCourse";
import type { LayerProps, PuttSkin } from "../8-putt-shot/skin";
import { KickGizmo } from "./KickGizmo";
import { Meadow } from "./Meadow";
import { text } from "./messages";
import "./kick.css";

const KickCourse = (props: LayerProps) => (
  <SideLayer {...props} reach={POWER_KICK_CONFIG.physics.cupReach} mound />
);

/** Power Kick Golf's look and words on the shared putt seat. */
const POWER_KICK_SKIN: PuttSkin = {
  name: "kick",
  config: POWER_KICK_CONFIG,
  get words() {
    return { aim: text.aim, armed: text.armed, score: "points" as const };
  },
  Backdrop: Meadow,
  Course: KickCourse,
  Gizmo: KickGizmo,
};

/** One seat of Power Kick Golf: the whole side-on pitch upright in this seat's frame. */
export function PowerKickSeat(props: SeatProps<PuttView, PuttAction>) {
  return <PuttSeat {...props} skin={POWER_KICK_SKIN} />;
}
