import {
  MINI_GOLF_CONFIG,
  type PuttAction,
  type PuttView,
} from "@web-games/two-player-core/games/75-mini-golf";
import type { SeatProps } from "../../catalog";
import { PullGizmo } from "../8-putt-shot/PullGizmo";
import { PuttSeat } from "../8-putt-shot/PuttSeat";
import type { PuttSkin } from "../8-putt-shot/skin";
import { Lawn } from "./Lawn";
import { MiniCourse } from "./MiniCourse";
import { text } from "./messages";
import "./golf.css";

/** Mini Golf's look and words on the shared putt seat. */
const MINI_GOLF_SKIN: PuttSkin = {
  name: "mini",
  config: MINI_GOLF_CONFIG,
  get words() {
    return { aim: text.aim, armed: text.armed, score: "points" as const };
  },
  Backdrop: Lawn,
  Course: MiniCourse,
  Gizmo: PullGizmo,
};

/** One seat of Mini Golf: the whole hole seen from above, tee nearest this seat. */
export function MiniGolfSeat(props: SeatProps<PuttView, PuttAction>) {
  return <PuttSeat {...props} skin={MINI_GOLF_SKIN} />;
}
