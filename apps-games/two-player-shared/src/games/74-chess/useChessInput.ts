import type { GestureSink, Point } from "@web-games/two-player-core";
import type { ChessAction, ChessView } from "@web-games/two-player-core/games/74-chess";
import type { CellPickModel } from "@web-games/two-player-core/kits/grid";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useSeatSink } from "../../input";
import { useGridTurn } from "../../kits/grid";
import { castleHint, castleViaRook } from "./castling";
import { type ChessLayout, cellOf, squareAtPoint, squareOf } from "./geometry";

const QUEEN = 5;

/** Chess actions as cells: a piece's square is the source, its destination the target. */
const CHESS_MODEL: CellPickModel<ChessAction> = {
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
  readonly hint: string | null;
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
  const [hint, setHint] = useState<string | null>(null);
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

  const current = {
    view,
    submit,
    turn,
    layout,
    whiteAtBottom,
    movable,
    targets,
    promotion,
    selected,
  };
  const latest = useRef(current);
  latest.current = current;

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let from: number | null = null;
    let holding = false;
    let selectionAtDown: number | null = null;
    const now = () => latest.current;
    const squareOfPoint = (point: Point): number | null =>
      squareAtPoint(now().layout, point, now().whiteAtBottom);
    const tap = (square: number): void => now().turn.onCellTap(cellOf(square));
    return {
      down(id, point) {
        if (finger !== null) return;
        setHint(null);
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
        selectionAtDown = now().selected;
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
        const { view, targets, submit } = now();
        const origin = start === square ? selectionAtDown : start;
        if (origin !== null) {
          const castle = castleViaRook(view, origin, square);
          if (castle) {
            submit(castle);
            return;
          }
          if (!targets.includes(square) && (start !== square || !view.position.board[square])) {
            const reason = castleHint(view, origin, square);
            if (reason) {
              setHint(reason);
              return;
            }
          }
        }
        if (!wasHolding) {
          tap(square);
          return;
        }
        // Dropped on its own square: it stays picked up. Dropped on a destination: play it.
        if (square !== start && targets.includes(square)) tap(square);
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
      setHint(null);
      setPromotion(null);
      setDrag(null);
    }
  }, [enabled]);

  return {
    hint,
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
