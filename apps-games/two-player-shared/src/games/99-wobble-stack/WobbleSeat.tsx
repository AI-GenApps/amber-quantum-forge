import type { StackAction, StackView } from "@web-games/two-player-core/games/19-critter-stack";
import type { SeatProps } from "../../catalog";
import type { StackLook } from "../19-critter-stack/look";
import { StackSeat } from "../19-critter-stack/StackSeat";
import { Blob, BlobDefs } from "./Blobs";
import "./wobble.css";

/** Wobble Stack: the same tower on a cool blue-violet backdrop, with soft glossy blobs. */
const WOBBLE_LOOK: StackLook = {
  id: "wobble",
  name: "Wobble Stack", // english: never shown, the catalog holds the name
  sky: ["#C9C6F7", "#9C99E6"],
  hills: "#8683D6",
  platform: "#5C6FA6",
  platformTop: "#8FA2D8",
  platformShade: "#3A4876",
  drop: "#FF6B57",
  dropText: "#3B1A14",
  ink: "#1F2350",
  Defs: BlobDefs,
  Art: Blob,
};

export function WobbleSeat(props: SeatProps<StackView, StackAction>) {
  return <StackSeat {...props} look={WOBBLE_LOOK} />;
}
