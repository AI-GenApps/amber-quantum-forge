import type { Bot, BotLevel } from "../../bot/types";
import { type BotMatchResult, type MatchRules, playBotMatch } from "../../harness";
import type { Seat } from "../../match/seats";
import { makeRng } from "./helpers.testkit";
import { type BloomAction, type BloomState, core } from "./index";

/** Single rounds (not matches) played by the bots through the harness, the first seat always moving first. */
const rules = (firstSeat: Seat): MatchRules<BloomState, BloomAction> => ({
  initial: (seed) =>
    core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null }),
  actor: (state) => state.turn,
  isLegal: (state, action) => core.isLegal(state, state.turn, action),
  apply: (state, action) => core.apply(state, state.turn, action, { rng: makeRng(0) }),
  outcome: (state) => core.outcome(state)?.winner ?? null,
});

const bot: Bot<BloomState, BloomAction> = {
  pick: (state, rng, level) =>
    (core.bot as Bot<ReturnType<typeof core.view>, BloomAction>).pick(
      core.view(state, state.turn),
      rng,
      level,
    ),
};

export const playRound = (
  seed: number,
  levels: Readonly<Record<Seat, BotLevel>>,
  firstSeat: Seat = "p1",
): BotMatchResult<BloomState> =>
  playBotMatch(rules(firstSeat), { p1: bot, p2: bot }, { seed, rng: makeRng(seed), levels });
