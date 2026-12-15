import type { GameCore } from "../../match/types";
import { createPuttBot } from "../8-putt-shot/bot";
import { createPuttCore } from "../8-putt-shot/core";
import type { PuttAction, PuttState, PuttView } from "../8-putt-shot/types";
import { MINI_GOLF_CONFIG } from "./config";

export { createPuttBot } from "../8-putt-shot/bot";
export * from "../8-putt-shot/types";
export { view } from "../8-putt-shot/view";
export * from "./config";
export * from "./courses";

export const meta = {
  id: 75,
  slug: "mini-golf",
  name: "Mini Golf",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** The putt engine with the top-down configuration: walls, bumpers, sand and a sliding gate. */
export const miniGolfCore: GameCore<PuttState, PuttAction, PuttView> = createPuttCore(
  MINI_GOLF_CONFIG,
  createPuttBot(MINI_GOLF_CONFIG),
);

export const core = miniGolfCore;
export default miniGolfCore;
