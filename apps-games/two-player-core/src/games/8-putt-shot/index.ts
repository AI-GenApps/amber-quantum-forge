import type { GameCore } from "../../match/types";
import { createPuttBot } from "./bot";
import { PUTT_SHOT_CONFIG } from "./config";
import { createPuttCore } from "./core";
import type { PuttAction, PuttState, PuttView } from "./types";

export * from "./bot";
export * from "./config";
export * from "./core";
export * from "./courses";
export * from "./flight";
export * from "./rules";
export * from "./scoring";
export * from "./shot";
export * from "./side-course";
export * from "./top-course";
export * from "./types";
export { view } from "./view";

export const meta = {
  id: 8,
  slug: "putt-shot",
  name: "Putt Shot",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Real-time because balls fly and roll on steps; `actor` is the seat whose turn it is. */
export const puttShotCore: GameCore<PuttState, PuttAction, PuttView> = createPuttCore(
  PUTT_SHOT_CONFIG,
  createPuttBot(PUTT_SHOT_CONFIG),
);

export const core = puttShotCore;
export default puttShotCore;
