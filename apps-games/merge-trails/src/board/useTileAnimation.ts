import type { TrailEvent } from "@web-games/merge-trails-core";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { advanceTiles, createCounter, type Effect, type Tile, tilesFromCells } from "./tiles";
import { EFFECT_MS, GHOST_MS } from "./timings";

export interface TileAnimation {
  readonly tiles: readonly Tile[];
  readonly effects: readonly Effect[];
  /** Replaces the tiles without animation (new game, undo, resume). */
  reset(cells: readonly number[]): void;
  /** Animates one move. With `animate` false the new tiles just appear. */
  apply(events: readonly TrailEvent[], cells: readonly number[], animate: boolean): void;
}

/** Keeps the tiles and short effects of a board; ghosts and effects clear themselves. */
export function useTileAnimation(initial: readonly number[]): TileAnimation {
  const counter = useRef(createCounter());
  const [tiles, setTiles] = useState<Tile[]>(() => tilesFromCells(initial, counter.current));
  const [effects, setEffects] = useState<Effect[]>([]);
  const latest = useRef(tiles);
  latest.current = tiles;
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
    };
  }, []);

  const later = useCallback((run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);

  const reset = useCallback((cells: readonly number[]) => {
    const next = tilesFromCells(cells, counter.current);
    latest.current = next;
    setTiles(next);
    setEffects([]);
  }, []);

  const apply = useCallback(
    (events: readonly TrailEvent[], cells: readonly number[], animate: boolean) => {
      const step = advanceTiles(latest.current, events, cells, counter.current, animate);
      latest.current = step.tiles;
      setTiles(step.tiles);
      if (step.tiles.some((tile) => tile.phase === "ghost")) {
        later(() => {
          const live = latest.current.filter((tile) => tile.phase !== "ghost");
          latest.current = live;
          setTiles(live);
        }, GHOST_MS);
      }
      if (step.effects.length > 0) {
        const added = step.effects.map((effect) => ({ ...effect, id: counter.current.next() }));
        setEffects((current) => [...current, ...(added as Effect[])]);
        later(() => {
          const gone = new Set(added.map((effect) => effect.id));
          setEffects((current) => current.filter((effect) => !gone.has(effect.id)));
        }, EFFECT_MS);
      }
    },
    [later],
  );

  return { tiles, effects, reset, apply };
}
