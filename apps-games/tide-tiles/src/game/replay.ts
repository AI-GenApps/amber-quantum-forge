import { core, decodeMoves, isOver, type Move, type State } from "@web-games/tide-tiles-core";

/** Every state of a run, from the first to the last; null when the moves do not replay or end the game early. */
export const replayStates = (seed: number, encoded: string): State[] | null => {
  const decoded = decodeMoves(encoded);
  if (!decoded.ok) return null;
  const states: State[] = [core.newGame(seed)];
  for (const move of decoded.moves) {
    const last = states[states.length - 1] as State;
    if (isOver(last)) return null;
    try {
      states.push(core.applyMove(last, move).state);
    } catch {
      return null;
    }
  }
  return states;
};

export const movesOf = (encoded: string): Move[] => {
  const decoded = decodeMoves(encoded);
  return decoded.ok ? [...decoded.moves] : [];
};
