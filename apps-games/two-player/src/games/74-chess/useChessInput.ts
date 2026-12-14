import type { GestureSink, Point } from "@web-games/two-player-core";
import type { ChessAction, ChessView } from "@web-games/two-player-core/games/74-chess";
import type { CellPickModel } from "@web-games/two-player-core/kits/grid";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useSeatSink } from "../../input";
import { useGridTurn } from "../../kits/grid";
import { type ChessLayout, cellOf, squareAtPoint, squareOf } from "./geometry";

const QUEEN = 5;

/** Chess actions as cells: a piece's square is the source, its destination the target. */
export const CHESS_MODEL: CellPickModel<ChessAction> = {
  origin: (action) => cellOf(action.from),
  target: (action) => cellOf(action.to),
};

/** A pawn reaching the last row: the chooser waits for one of four pieces. */
export interface PendingPromotion {
  readonly from: number;
  readonly to: number;
}

export interface ChessInputOptions {
  view: ChessView;
  layout: ChessLayout;
  whiteAtBottom: boolean;
  /** True on this seat's turn, in play, when no bot plays it. */
  enabled: boolean;
  submit(action: ChessAction): boolean;
}

export interface ChessInput {
  readonly selected: number | null;
  readonly targets: readonly number[];
  /** Squares of this seat's pieces that can move now. */
  readonly movable: readonly number[];
  readonly drag: { square: number; point: Point } | null;
  readonly promotion: PendingPromotion | null;
  tapSquare(square: number): void;
  choosePromotion(piece: number): void;
  cancelPromotion(): void;
}

/**
 * Turns a seat's touches into chess moves: tap a piece then a destination, or drag a piece onto
 * one. Select and target logic is the grid kit's; this adds the finger-held piece and the
 * promotion chooser. One finger per seat: a second one waits.
 */
export const useChessInput = ({
  view,
  layout,
  whiteAtBottom,
  enabled,
  submit,
}: ChessInputOptions): ChessInput => {
  const [promotion, setPromotion] = useState<PendingPromotion | null>(null);
  const [drag, setDrag] = useState<{ square: number; point: Point } | null>(null);

  // One entry per from/to pair: the promotion piece is chosen in the chooser, not by the kit.
  const actions = useMemo<ChessAction[]>(() => {
    if (!enabled) return [];
    const seen = new Map<string, ChessAction>();
    for (const move of view.legal) {
      if (move.promotion !== 0 && move.promotion !== QUEEN) continue;
      seen.set(`${move.from}-${move.to}`, {
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
    }
    return [...seen.values()];
  }, [enabled, view.legal]);

  const turn = useGridTurn<ChessAction>({
    actions,
    model: CHESS_MODEL,
    enabled: enabled && promotion === null,
    submit: (action) => {
      if (action.promotion !== 0) {
        setPromotion({ from: action.from, to: action.to });
        return true;
      }
      return submit(action);
    },
  });

  const selected = turn.selected === null ? null : squareOf(turn.selected);
  const targets = useMemo(
    () => (turn.selected === null ? [] : turn.tappable.map(squareOf)),
    [turn.selected, turn.tappable],
  );
  const movable = useMemo(() => [...new Set(actions.map((a) => a.from))], [actions]);

  const latest = useRef({ turn, layout, whiteAtBottom, movable, targets, promotion, selected });
  latest.current = { turn, layout, whiteAtBottom, movable, targets, promotion, selected };

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let from: number | null = null;
    let holding = false;
    const now = () => latest.current;
    const squareOfPoint = (point: Point): number | null =>
      squareAtPoint(now().layout, point, now().whiteAtBottom);
    const tap = (square: number): void => now().turn.onCellTap(cellOf(square));
    return {
      down(id, point) {
        if (finger !== null) return;
        if (now().promotion !== null) {
          // A touch outside the chooser puts the pawn back.
          setPromotion(null);
          return;
        }
        const square = squareOfPoint(point);
        if (square === null) return;
        finger = id;
        from = square;
        holding = false;
        // Picking up a movable piece selects it at once, so its hints show while it is dragged.
        if (now().movable.includes(square) && now().selected !== square) {
          tap(square);
          holding = true;
        }
      },
      move(id, point) {
        if (id !== finger || !holding || from === null) return;
        setDrag({ square: from, point });
      },
      up(id, point) {
        if (id !== finger) return;
        const start = from;
        const wasHolding = holding;
        finger = null;
        from = null;
        holding = false;
        setDrag(null);
        const square = squareOfPoint(point);
        if (square === null || start === null) return;
        if (!wasHolding) {
          tap(square);
          return;
        }
        // Dropped on its own square: it stays picked up. Dropped on a destination: play it.
        if (square !== start && now().targets.includes(square)) tap(square);
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        from = null;
        holding = false;
        setDrag(null);
      },
    };
  }, [enabled]);
  useSeatSink(sink);

  useEffect(() => {
    if (!enabled) {
      setPromotion(null);
      setDrag(null);
    }
  }, [enabled]);

  return {
    selected,
    targets,
    movable,
    drag,
    promotion,
    tapSquare: (square) => turn.onCellTap(cellOf(square)),
    choosePromotion: (piece) => {
      if (promotion === null) return;
      const action = { from: promotion.from, to: promotion.to, promotion: piece };
      setPromotion(null);
      submit(action);
    },
    cancelPromotion: () => setPromotion(null),
  };
};
