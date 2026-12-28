import type { GestureSink, Point, Seat } from "@web-games/two-player-core";
import type {
  BackgammonAction,
  BackgammonView,
  MoveSource,
} from "@web-games/two-player-core/games/26-backgammon";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useSeatSink } from "../../input";
import { type BgLayout, nearestSpot, type Spot } from "./geometry";
import {
  AUTO_PLAY_MS,
  hasDieChoice,
  type Option,
  onlyMove,
  optionsOf,
  sourcesOf,
  targetsFor,
} from "./moves";

/** A finger that moves farther than this is carrying the checker, not tapping. */
const DRAG_PX = 8;

export interface BackgammonInputOptions {
  view: BackgammonView;
  seat: Seat;
  layout: BgLayout;
  /** True on this seat's turn, in play, when no bot plays it. */
  enabled: boolean;
  submit(action: BackgammonAction): boolean;
  /** Called with the spot a checker went to, after the core accepted the move. */
  onMoved?(option: Option): void;
}

export interface BackgammonInput {
  readonly options: readonly Option[];
  readonly selected: MoveSource | null;
  /** Landings of the selected checker, each with the die it would use. */
  readonly targets: ReadonlyMap<Spot, number>;
  readonly movable: readonly Spot[];
  /** The finger-held checker while it is carried. */
  readonly drag: Point | null;
  readonly dieChoice: boolean;
  readonly highDie: boolean;
  swapDie(): void;
  tapSpot(spot: Spot): void;
}

/**
 * Turns a seat's touches into backgammon moves: tap a checker, then a ringed landing, or press a
 * checker and slide it onto one. A press snaps to the nearest checker that can move, or, with one
 * lifted, to the nearest landing. When the turn has exactly one legal move it is played after a
 * short pause. One finger per seat.
 */
export const useBackgammonInput = ({
  view,
  seat,
  layout,
  enabled,
  submit,
  onMoved,
}: BackgammonInputOptions): BackgammonInput => {
  const [selected, setSelected] = useState<MoveSource | null>(null);
  const [drag, setDrag] = useState<Point | null>(null);
  const [highDie, setHighDie] = useState(false);

  const options = useMemo(
    () => (enabled && view.phase === "move" ? optionsOf(view, seat) : []),
    [enabled, view, seat],
  );
  const movable = useMemo(() => sourcesOf(options), [options]);
  const targets = useMemo(
    () => (selected === null ? new Map<Spot, number>() : targetsFor(options, selected, highDie)),
    [options, selected, highDie],
  );
  const dieChoice = selected !== null && hasDieChoice(options, selected);

  // A new position (a move was made, the turn changed) puts the checker back.
  // biome-ignore lint/correctness/useExhaustiveDependencies: these only say when to reset
  useEffect(() => {
    setSelected(null);
    setDrag(null);
  }, [view.moves, view.turn, enabled]);

  const latest = useRef({ options, movable, targets, selected, layout, submit, onMoved });
  latest.current = { options, movable, targets, selected, layout, submit, onMoved };

  const play = useCallback((to: Spot): void => {
    const now = latest.current;
    const die = now.targets.get(to);
    if (now.selected === null || die === undefined) return;
    const option = now.options.find((o) => o.from === now.selected && o.die === die && o.to === to);
    if (!option) return;
    setSelected(null);
    if (now.submit({ type: "move", from: option.from, die: option.die })) now.onMoved?.(option);
  }, []);

  const tapSpot = (spot: Spot): void => {
    const now = latest.current;
    if (now.selected !== null && now.targets.has(spot)) {
      play(spot);
      return;
    }
    if (now.movable.includes(spot))
      setSelected(now.selected === spot ? null : (spot as MoveSource));
  };

  // The only legal move of a turn plays itself after a pause.
  const only = onlyMove(options);
  const onlyKey = only === null ? null : `${view.moves}:${only.from}:${only.die}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the move
  useEffect(() => {
    if (only === null) return undefined;
    const timer = setTimeout(() => {
      if (latest.current.submit({ type: "move", from: only.from, die: only.die })) {
        latest.current.onMoved?.(only);
      }
    }, AUTO_PLAY_MS);
    return () => clearTimeout(timer);
  }, [onlyKey]);

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let origin: Point | null = null;
    let pressed: Spot | null = null;
    let wasSelected = false;
    let dragging = false;
    const nearest = (point: Point, spots: readonly Spot[]): Spot | null =>
      nearestSpot(latest.current.layout, seat, point, spots);
    const reset = (): void => {
      finger = null;
      origin = null;
      pressed = null;
      dragging = false;
      setDrag(null);
    };
    return {
      down(id, point) {
        if (finger !== null) return;
        const now = latest.current;
        finger = id;
        origin = point;
        dragging = false;
        pressed = null;
        wasSelected = false;
        // With a checker lifted, a press near a landing waits for the lift-off.
        if (now.selected !== null && nearest(point, [...now.targets.keys()]) !== null) return;
        const spot = nearest(point, now.movable);
        if (spot === null) return;
        pressed = spot;
        wasSelected = now.selected === spot;
        if (!wasSelected) setSelected(spot as MoveSource);
      },
      move(id, point) {
        if (id !== finger || origin === null || pressed === null) return;
        if (!dragging && Math.hypot(point.x - origin.x, point.y - origin.y) < DRAG_PX) return;
        dragging = true;
        setDrag(point);
      },
      up(id, point) {
        if (id !== finger) return;
        const now = latest.current;
        const held = pressed;
        const carried = dragging;
        const before = wasSelected;
        reset();
        const landings = (): Spot | null =>
          now.selected === null ? null : nearest(point, [...now.targets.keys()]);
        if (carried) {
          // A checker carried onto a landing plays; let go anywhere else and it goes back.
          const landing = landings();
          if (landing !== null) play(landing);
          else setSelected(null);
          return;
        }
        // A tap on a checker lifts it (or puts it back); a tap near a landing plays it.
        if (held !== null) {
          if (before) setSelected(null);
          return;
        }
        const landing = landings();
        if (landing !== null) play(landing);
      },
      cancel(id) {
        if (id !== finger) return;
        reset();
      },
    };
  }, [enabled, seat, play]);
  useSeatSink(sink);

  return {
    options,
    selected,
    targets,
    movable,
    drag,
    dieChoice,
    highDie,
    swapDie: () => setHighDie((value) => !value),
    tapSpot,
  };
};
