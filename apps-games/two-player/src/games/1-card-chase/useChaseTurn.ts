import type { Seat } from "@web-games/two-player-core";
import {
  type Card,
  type ChaseAction,
  type ChaseView,
  distinctMoves,
  legalMoves,
  type MoveAction,
} from "@web-games/two-player-core/games/1-card-chase";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

/** One legal move on its own plays itself after 0.8 s. */
export const AUTO_PLAY_MS = 800;
/** A card with no move stays on show for 1 s. */
export const PASS_HOLD_MS = 1000;

/** How long input stays locked after a play: about half a second a few squares, at most 1.2 s. */
export const lockFor = (last: NonNullable<ChaseView["last"]>): number =>
  last.kind === "pass" ? PASS_HOLD_MS : Math.min(1200, 300 + Math.abs(last.to - last.from) * 70);

export interface ChaseTurn {
  /** This copy takes input now: a person's seat, on turn, in play. */
  readonly mine: boolean;
  readonly moves: readonly MoveAction[];
  /** My pawn indexes the shown card can play. */
  readonly movable: ReadonlySet<number>;
  /** Rival pawn indexes a swap with the selected pawn can take. */
  readonly targets: ReadonlySet<number>;
  readonly selected: number | null;
  readonly card: Card | null;
  tapDeck(): boolean;
  tapMine(pawn: number): void;
  tapRival(pawn: number): void;
  commit(): void;
  cancel(): void;
}

/** The selection and commit flow of one seat: draw, pick a pawn, preview, confirm. */
export const useChaseTurn = (
  seat: Seat,
  view: ChaseView,
  active: boolean,
  submit: (action: ChaseAction) => boolean,
  now: () => number = Date.now,
): ChaseTurn => {
  const mine = active && view.winner === null && view.turn === seat;
  const card = view.shown;
  const moves = useMemo(
    () => (mine && view.phase === "move" && card ? legalMoves(view.pawns, seat, card) : []),
    [mine, view.phase, view.pawns, card, seat],
  );
  const [choice, setChoice] = useState<{ stamp: string; pawn: number } | null>(null);
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const lockUntil = useRef(0);

  const stamp = `${view.draws.p1}.${view.draws.p2}.${view.phase}.${view.turn}.${view.winner}`;
  const seen = useRef<ChaseView["last"]>(view.last);
  if (seen.current !== view.last) {
    seen.current = view.last;
    if (view.last) lockUntil.current = now() + lockFor(view.last);
  }
  // A choice belongs to one decision: a new draw or a new turn drops it.
  const selected = choice !== null && choice.stamp === stamp ? choice.pawn : null;
  const setSelected = (pawn: number | null): void =>
    setChoice(pawn === null ? null : { stamp, pawn });

  const movable = useMemo(() => new Set(moves.map((move) => move.pawn)), [moves]);
  const targets = useMemo(
    () =>
      new Set(
        moves.flatMap((move) =>
          move.type === "swap" && move.pawn === selected ? [move.rival] : [],
        ),
      ),
    [moves, selected],
  );

  // A single legal move plays itself after a short pause, through an ordinary action.
  useEffect(() => {
    if (!mine || view.phase !== "move" || !card) return undefined;
    const only = distinctMoves(view.pawns, seat, card);
    const move = only[0];
    if (only.length !== 1 || !move) return undefined;
    const timer = setTimeout(() => submitRef.current(move), AUTO_PLAY_MS);
    return () => clearTimeout(timer);
  }, [mine, view.phase, view.pawns, card, seat]);

  const locked = (): boolean => now() < lockUntil.current;
  const play = (action: ChaseAction): void => {
    if (submit(action)) setSelected(null);
  };

  return {
    mine,
    moves,
    movable,
    targets,
    selected,
    card,
    tapDeck: () => {
      if (!mine || view.phase !== "draw" || locked()) return false;
      return submit({ type: "draw" });
    },
    tapMine: (pawn) => {
      if (!mine || view.phase !== "move" || locked() || !movable.has(pawn)) return;
      if (card?.kind !== "swap" && selected === pawn) play({ type: "move", pawn });
      else setSelected(selected === pawn ? null : pawn);
    },
    tapRival: (rival) => {
      if (!mine || locked() || selected === null || !targets.has(rival)) return;
      play({ type: "swap", pawn: selected, rival });
    },
    commit: () => {
      if (!mine || locked() || selected === null || card?.kind === "swap") return;
      play({ type: "move", pawn: selected });
    },
    cancel: () => setSelected(null),
  };
};
