import { core, type ForgeEvent } from "@web-games/element-forge-core";

export const SEED = 4242;

/** Moves (first legal swipe each time) until `stop` says so; the board the UI starts with is `SEED`. */
export const botMoves = (
  seed: number,
  stop: (events: readonly ForgeEvent[], count: number) => boolean,
  limit = 2000,
): number[] => {
  let state = core.newGame(seed);
  const moves: number[] = [];
  while (!core.isOver(state) && moves.length < limit) {
    const move = core.legalMoves(state)[0] as number;
    const step = core.applyMove(state, move);
    state = step.state;
    moves.push(move);
    if (stop(step.events, moves.length)) break;
  }
  return moves;
};

export const untilMerge = (seed: number): number[] =>
  botMoves(seed, (events) => events.some((event) => event.type === "merge"));

export const untilOver = (seed: number): number[] => botMoves(seed, () => false);
