import type { GameCore } from "../../match/types";
import { createMoleBot } from "./bot";
import { apply, initMole, isLegal, outcome, step, view } from "./rules";
import type { MoleAction, MoleState, MoleView } from "./types";

export { createMoleBot, MIN_GAP_TICKS, MOLE_BOT_LEVELS, type MoleBotLevel } from "./bot";
export {
  FIRST_WAVE_TICKS,
  HIT_DELAY_TICKS,
  HIT_DROP_TICKS,
  HOLES,
  isHittable,
  lifeFor,
  MAX_UP,
  MINE_CHANCE,
  POINTS_TO_WIN,
  waveGap,
} from "./rules";
export type { Mole, MoleAction, MoleKind, MoleState, MoleView } from "./types";

/** Catalog metadata for game 43. */
export const metadata = {
  id: 43,
  slug: "mole-pop",
  name: "Mole Pop",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/** Real-time mole waves on mirrored fields: hit only your colour, first to 30 points wins. */
export const core: GameCore<MoleState, MoleAction, MoleView> = {
  id: "43-mole-pop",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createMoleBot(),
  init: () => initMole(),
  actor: (state) => (state.winner === null ? "both" : null),
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state, { rng }) => step(state, rng),
  outcome,
  score: (state) => state.scores,
  view,
};

export const moleCore = core;
export const moleMetadata = metadata;
