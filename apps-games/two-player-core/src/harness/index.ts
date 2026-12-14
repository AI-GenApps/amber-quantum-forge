import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../bot";
import type { Seat } from "../match";

/** What the harness needs from a game's rules to play two bots against each other. */
export interface MatchRules<S, A> {
  initial(seed: number): S;
  /** Whose turn it is. */
  actor(state: S): Seat;
  isLegal(state: S, action: A): boolean;
  apply(state: S, action: A): S;
  /** The winner, "draw", or null while the match is still running. */
  outcome(state: S): Seat | "draw" | null;
}

export interface BotMatchOptions {
  seed: number;
  rng: Rng;
  levels: Readonly<Record<Seat, BotLevel>>;
  /** Stops a match that never ends; the result is then "unfinished". Default 2000. */
  maxPlies?: number;
}

export interface BotMatchResult<S> {
  winner: Seat | "draw" | "unfinished";
  plies: number;
  state: S;
}

export const DEFAULT_MAX_PLIES = 2000;

/** Plays one match. A bot that submits an illegal action fails the run with a clear message. */
export const playBotMatch = <S, A>(
  rules: MatchRules<S, A>,
  bots: Readonly<Record<Seat, Bot<S, A>>>,
  options: BotMatchOptions,
): BotMatchResult<S> => {
  const maxPlies = options.maxPlies ?? DEFAULT_MAX_PLIES;
  let state = rules.initial(options.seed);
  let plies = 0;
  for (;;) {
    const outcome = rules.outcome(state);
    if (outcome !== null) return { winner: outcome, plies, state };
    if (plies >= maxPlies) return { winner: "unfinished", plies, state };
    const seat = rules.actor(state);
    const action = bots[seat].pick(state, options.rng, options.levels[seat]);
    if (!rules.isLegal(state, action)) {
      throw new Error(`playBotMatch: ${seat} chose an illegal action at ply ${plies}`);
    }
    state = rules.apply(state, action);
    plies += 1;
  }
};

export interface TallyResult {
  wins: Readonly<Record<Seat, number>>;
  draws: number;
  unfinished: number;
}

/** Plays many matches with consecutive seeds and counts the results per seat. */
export const tallyBotMatches = <S, A>(
  rules: MatchRules<S, A>,
  bots: Readonly<Record<Seat, Bot<S, A>>>,
  options: BotMatchOptions & { matches: number },
): TallyResult => {
  const wins: Record<Seat, number> = { p1: 0, p2: 0 };
  let draws = 0;
  let unfinished = 0;
  for (let i = 0; i < options.matches; i += 1) {
    const { winner } = playBotMatch(rules, bots, { ...options, seed: options.seed + i });
    if (winner === "draw") draws += 1;
    else if (winner === "unfinished") unfinished += 1;
    else wins[winner] += 1;
  }
  return { wins, draws, unfinished };
};
