import type { GestureSink, Point } from "@web-games/two-player-core";
import type { CheckersAction } from "@web-games/two-player-core/games/45-checkers";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type CheckersLayout, squareFromPoint } from "./geometry";

export interface CheckersInput {
  /** Hops the seat may play now (empty when it is not the seat's turn). */
  hops: readonly CheckersAction[];
  /** The square of the piece that must keep jumping, or null. */
  chain: number | null;
  layout: CheckersLayout;
  enabled: boolean;
  submit(action: CheckersAction): boolean;
}

export interface CheckersPicker {
  sink: GestureSink | null;
  /** The lit piece: the chain piece, or the one the seat selected. */
  active: number | null;
  targets: readonly number[];
  movable: ReadonlySet<number>;
  hover: number | null;
  /** The keyboard and screen reader route: acts on a square as a tap would. */
  pick(square: number): void;
}

/** The one field of a ref the controller uses. */
interface Ref<T> {
  current: T;
}

interface Controller {
  sink: GestureSink;
  pick(square: number): void;
}

/** The select-then-move logic, reading the latest props through `live` so it never needs rebuilding. */
const createController = (
  live: Ref<CheckersInput>,
  picked: Ref<number | null>,
  setSelected: (square: number | null) => void,
  setHover: (square: number | null) => void,
): Controller => {
  const select = (square: number | null): void => {
    picked.current = square;
    setSelected(square);
  };
  const activeNow = (): number | null => {
    const now = live.current;
    if (!now.enabled) return null;
    if (now.chain !== null) return now.chain;
    const current = picked.current;
    return current !== null && now.hops.some((hop) => hop.from === current) ? current : null;
  };
  const canMove = (square: number): boolean => live.current.hops.some((hop) => hop.from === square);
  const targetsOf = (square: number | null): number[] =>
    square === null ? [] : live.current.hops.filter((h) => h.from === square).map((h) => h.to);
  const play = (from: number, to: number): void => {
    select(null);
    live.current.submit({ from, to });
  };

  let finger: number | null = null;
  let lifted: number | null = null;
  let wasActive = false;
  const sink: GestureSink = {
    down(id: number, point: Point) {
      if (finger !== null || !live.current.enabled) return;
      finger = id;
      const square = squareFromPoint(live.current.layout, point);
      wasActive = square !== null && square === activeNow();
      lifted = null;
      if (square !== null && live.current.chain === null && canMove(square)) {
        lifted = square;
        select(square);
      }
    },
    move(id: number, point: Point) {
      if (id !== finger) return;
      const square = squareFromPoint(live.current.layout, point);
      setHover(square !== null && targetsOf(activeNow()).includes(square) ? square : null);
    },
    up(id: number, point: Point) {
      if (id !== finger) return;
      finger = null;
      setHover(null);
      const square = squareFromPoint(live.current.layout, point);
      const now = activeNow();
      if (square !== null && now !== null && targetsOf(now).includes(square)) {
        play(now, square);
        return;
      }
      if (lifted !== null) {
        // A tap on the selected piece puts it down; a drag that ended elsewhere keeps it lit.
        if (square === lifted && wasActive) select(null);
        return;
      }
      if (live.current.chain === null) select(null);
    },
    cancel(id: number) {
      if (id !== finger) return;
      finger = null;
      setHover(null);
    },
  };

  return {
    sink,
    pick(square) {
      const now = activeNow();
      if (now !== null && targetsOf(now).includes(square)) {
        play(now, square);
        return;
      }
      if (live.current.chain === null && canMove(square)) {
        select(square === now ? null : square);
        return;
      }
      if (live.current.chain === null) select(null);
    },
  };
};

/**
 * Select-then-move for one seat: tap a piece, tap a dot; or press a piece, slide and release on a dot.
 * During a jump chain the chain piece stays lit and only its next landings are offered.
 */
export function useCheckersInput(input: CheckersInput): CheckersPicker {
  const { hops, chain, enabled } = input;
  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const picked = useRef<number | null>(null);
  const live = useRef(input);
  live.current = input;
  const controller = useMemo(() => createController(live, picked, setSelected, setHover), []);

  // A seat that lost the turn (or the round ended) keeps no selection.
  useEffect(() => {
    if (!enabled) {
      picked.current = null;
      setSelected(null);
    }
  }, [enabled]);

  const movable = useMemo(() => new Set(hops.map((hop) => hop.from)), [hops]);
  const active = enabled
    ? (chain ?? (selected !== null && movable.has(selected) ? selected : null))
    : null;
  const targets = active === null ? [] : hops.filter((h) => h.from === active).map((h) => h.to);
  return {
    sink: enabled ? controller.sink : null,
    active,
    targets,
    movable,
    hover,
    pick: controller.pick,
  };
}
