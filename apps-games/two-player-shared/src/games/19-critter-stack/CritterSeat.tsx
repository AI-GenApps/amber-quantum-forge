import type { StackAction, StackView } from "@web-games/two-player-core/games/19-critter-stack";
import type { SeatProps } from "../../catalog";
import { PALETTE } from "../../theme";
import { Critter } from "./Critters";
import type { StackLook } from "./look";
import { StackSeat } from "./StackSeat";

/** Critter Stack: a warm peach backdrop, a moss platform and six small flat-colour critters. */
const CRITTER_LOOK: StackLook = {
  id: "critter",
  name: "Critter Stack", // english: id; the spoken name is in messages
  sky: ["#FFD9B8", "#FFC59C"],
  hills: "#F2AE86",
  platform: "#6FA05A",
  platformTop: "#A3CF7E",
  platformShade: "#456F3C",
  drop: PALETTE.coral,
  dropText: "#3B1A14",
  ink: "#4A2E2A",
  Art: Critter,
};

export function CritterSeat(props: SeatProps<StackView, StackAction>) {
  return <StackSeat {...props} look={CRITTER_LOOK} />;
}
