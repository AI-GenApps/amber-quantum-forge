import { type Coord, coordKey, sameCoord } from "./board";

/** How a game's actions map onto board cells, so taps can be turned into actions. */
export interface CellPickModel<A> {
  /** The cell a piece starts from, or null/absent for an action with no source (placing a piece). */
  origin?(action: A): Coord | null;
  /** The cell the action lands on. */
  target(action: A): Coord;
}

export interface PickResult<A> {
  /** The cell now selected (a source waiting for its target), or null. */
  readonly selected: Coord | null;
  /** The action to submit, or null when the tap only changed the selection. */
  readonly action: A | null;
}

const originOf = <A>(model: CellPickModel<A>, action: A): Coord | null =>
  model.origin?.(action) ?? null;

/** Every cell that can be tapped now: sources when nothing is selected, else the selected piece's targets. */
export const pickableCells = <A>(
  actions: readonly A[],
  model: CellPickModel<A>,
  selected: Coord | null,
): Coord[] => {
  const seen = new Map<string, Coord>();
  for (const action of actions) {
    const origin = originOf(model, action);
    const cell =
      selected === null
        ? (origin ?? model.target(action))
        : origin !== null && sameCoord(origin, selected)
          ? model.target(action)
          : null;
    if (cell) seen.set(coordKey(cell), cell);
  }
  return [...seen.values()];
};

/**
 * One tap on a cell. Tapping a source selects it, tapping one of its targets plays the action,
 * tapping the selected cell again or anything else clears the selection. Games whose actions have
 * no source (placing a piece) play on the first tap.
 */
export const pickCell = <A>(
  actions: readonly A[],
  model: CellPickModel<A>,
  selected: Coord | null,
  tapped: Coord,
): PickResult<A> => {
  if (selected !== null) {
    const played = actions.find((a) => {
      const origin = originOf(model, a);
      return origin !== null && sameCoord(origin, selected) && sameCoord(model.target(a), tapped);
    });
    if (played !== undefined) return { selected: null, action: played };
  }
  const isSource = actions.some((a) => {
    const origin = originOf(model, a);
    return origin !== null && sameCoord(origin, tapped);
  });
  if (isSource && (selected === null || !sameCoord(selected, tapped))) {
    return { selected: tapped, action: null };
  }
  const placed = actions.find(
    (a) => originOf(model, a) === null && sameCoord(model.target(a), tapped),
  );
  if (selected === null && placed !== undefined) return { selected: null, action: placed };
  return { selected: null, action: null };
};
