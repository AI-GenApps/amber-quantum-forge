import type { GameCore } from "../../match/types";
import { createPuttBot } from "../8-putt-shot/bot";
import { createPuttCore } from "../8-putt-shot/core";
import type { PuttAction, PuttState, PuttView } from "../8-putt-shot/types";
import { POWER_KICK_CONFIG } from "./config";

export { createPuttBot } from "../8-putt-shot/bot";
export * from "../8-putt-shot/types";
export { view } from "../8-putt-shot/view";
export * from "./config";
export * from "./courses";

export const meta = {
  id: 100,
  slug: "power-kick-golf",
  name: "Power Kick Golf",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** The putt engine with the kick configuration: an angle from the finger, power from a held press. */
export const powerKickGolfCore: GameCore<PuttState, PuttAction, PuttView> = createPuttCore(
  POWER_KICK_CONFIG,
  createPuttBot(POWER_KICK_CONFIG),
);

export const core = powerKickGolfCore;
export default powerKickGolfCore;
