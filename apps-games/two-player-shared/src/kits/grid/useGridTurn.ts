import type { CellPickModel, Coord } from "@web-games/two-player-core/kits/grid";
import { pickableCells, pickCell } from "@web-games/two-player-core/kits/grid";
import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import type { CellHighlight } from "./GridBoard";

export interface GridTurnOptions<A> {
  /** The legal actions for this seat right now (empty when it is not its turn). */
  actions: readonly A[];
  /** How actions map to cells. */
  model: CellPickModel<A>;
  /** False when a bot plays this seat or the match is not in play: taps do nothing. */
  enabled: boolean;
  /** Sends the action through the match runner; returns whether the rules took it. */
  submit(action: A): boolean;
}

export interface GridTurn {
  readonly selected: Coord | null;
  /** Highlights to draw: the selected cell, plus sources or targets to tap next. */
  readonly highlights: readonly CellHighlight[];
  /** Cells to make tap targets. */
  readonly tappable: readonly Coord[];
  readonly onCellTap: (at: Coord) => void;
}

/**
 * The view half of a grid-turn game: turns taps into the seat's actions. Games with a piece to
 * move get two-tap select-then-target; games that place a piece play on the first tap.
 */
export const useGridTurn = <A>({
  actions,
  model,
  enabled,
  submit,
}: GridTurnOptions<A>): GridTurn => {
  const [selected, setSelected] = useState<Coord | null>(null);

  // A selection belongs to one turn: drop it when the seat stops being able to act.
  useEffect(() => {
    if (!enabled || actions.length === 0) setSelected(null);
  }, [enabled, actions.length]);

  const tappable = useMemo(
    () => (enabled ? pickableCells(actions, model, selected) : []),
    [enabled, actions, model, selected],
  );

  const highlights = useMemo<CellHighlight[]>(() => {
    if (!enabled) return [];
    const next: CellHighlight[] = [];
    if (selected) next.push({ at: selected, kind: "select" });
    for (const at of tappable) next.push({ at, kind: selected ? "target" : "source" });
    return next.filter((h) => model.origin !== undefined || h.kind !== "source");
  }, [enabled, selected, tappable, model]);

  const onCellTap = useCallback(
    (at: Coord): void => {
      if (!enabled) return;
      const result = pickCell(actions, model, selected, at);
      setSelected(result.selected);
      if (result.action !== null) submit(result.action);
    },
    [enabled, actions, model, selected, submit],
  );

  return { selected, highlights, tappable, onCellTap };
};
