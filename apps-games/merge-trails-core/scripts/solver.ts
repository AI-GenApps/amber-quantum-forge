import {
  highestTier,
  iceLeft,
  type LevelBase,
  levelSeed,
  type Rules,
  type State,
  startLevel,
  stepWith,
} from "../src/index";

export interface SolveResult {
  /** The shortest winning move list the beam found, or null. */
  readonly moves: number[] | null;
  readonly expanded: number;
}

const rulesOf = (base: LevelBase, maxDepth: number): Rules => ({
  goal: base.goal,
  moveLimit: maxDepth,
  spawnEvery: base.spawnEvery,
  spawnTiers: base.spawnTiers,
  stars: null,
});

/** How close a state is to the goal: bigger is better. Only used to prune the beam. */
const progress = (state: State, base: LevelBase): number => {
  const empties = state.cells.filter((cell) => cell === 0).length;
  const goal = base.goal;
  let aim = state.score;
  if (goal.kind === "tier") aim = highestTier(state.cells) * 10_000 + state.score;
  else if (goal.kind === "ice") aim = (25 - iceLeft(state.cells)) * 10_000 + state.score;
  return aim + empties * 3;
};

const keyOf = (state: State): string => `${state.cells.join(",")}|${state.rng}`;

/**
 * Breadth-first search by move count with a beam: every depth keeps only the `beam` most
 * promising distinct states. The first win it reaches is the shortest one inside the beam, so
 * `moves.length` is an upper bound of the true minimum. Deterministic, no randomness.
 */
export const solveLevel = (base: LevelBase, beam: number, maxDepth: number): SolveResult => {
  const rules = rulesOf(base, maxDepth);
  let frontier: { state: State; path: number[] }[] = [
    { state: startLevel(base, rules, levelSeed(base.id)), path: [] },
  ];
  let expanded = 0;
  for (let depth = 0; depth < maxDepth && frontier.length > 0; depth += 1) {
    const next = new Map<string, { state: State; path: number[] }>();
    for (const { state, path } of frontier) {
      for (const move of [0, 1, 2, 3]) {
        let step: ReturnType<typeof stepWith>;
        try {
          step = stepWith(state, move, rules);
        } catch {
          continue;
        }
        expanded += 1;
        const child = { state: step.state, path: [...path, move] };
        if (step.state.status === "won") return { moves: child.path, expanded };
        if (step.state.status === "playing") next.set(keyOf(step.state), child);
      }
    }
    frontier = Array.from(next.values())
      .sort((a, b) => progress(b.state, base) - progress(a.state, base))
      .slice(0, beam);
  }
  return { moves: null, expanded };
};
