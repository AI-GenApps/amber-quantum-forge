import {
  type Color,
  fileOf,
  KING,
  type Move,
  MoveFlag,
  pieceColor,
  pieceType,
  QUEEN,
  ROOK,
  rankOf,
  type Square,
} from "@web-games/chess-core";

interface DragState {
  readonly from: Square;
  readonly active: boolean;
  readonly wasSelected: boolean;
}

export interface InputState {
  readonly selected: Square | null;
  readonly drag: DragState | null;
  readonly focus: Square;
}

export interface InputContext {
  readonly board: Uint8Array;
  readonly legal: readonly Move[];
  readonly selectableColor: Color | null;
  readonly autoQueen: boolean;
}

export type InputEffect =
  | { readonly kind: "none" }
  | { readonly kind: "select"; readonly square: Square }
  | { readonly kind: "deselect" }
  | { readonly kind: "move"; readonly move: Move }
  | {
      readonly kind: "promote";
      readonly from: Square;
      readonly to: Square;
      readonly moves: readonly Move[];
    }
  | { readonly kind: "illegal"; readonly from: Square; readonly to: Square };

export interface InputResult {
  readonly state: InputState;
  readonly effect: InputEffect;
}

const NONE: InputEffect = { kind: "none" };

export const initialInput = (focus: Square = 12): InputState => ({
  selected: null,
  drag: null,
  focus,
});

const pieceAtSquare = (board: Uint8Array, square: Square): number => board[square] ?? 0;

const ownsSquare = (ctx: InputContext, square: Square): boolean => {
  const piece = pieceAtSquare(ctx.board, square);
  return ctx.selectableColor !== null && piece !== 0 && pieceColor(piece) === ctx.selectableColor;
};

const castleTargetViaRook = (
  ctx: InputContext,
  from: Square,
  rookSquare: Square,
): Square | null => {
  const mover = pieceAtSquare(ctx.board, from);
  const rook = pieceAtSquare(ctx.board, rookSquare);
  if (mover === 0 || rook === 0) return null;
  if (pieceType(mover) !== KING || pieceType(rook) !== ROOK) return null;
  if (pieceColor(mover) !== pieceColor(rook) || rankOf(from) !== rankOf(rookSquare)) return null;
  const target = fileOf(rookSquare) > fileOf(from) ? from + 2 : from - 2;
  return ctx.legal.some((move) => move.from === from && move.to === target) ? target : null;
};

const isCastle = (move: Move): boolean => (move.flags & MoveFlag.Castle) !== 0;

/** Where the king ends up after a castle: the g or c file of its own rank. */
const kingLanding = (move: Move): Square => (move.from & 56) + (move.to > move.from ? 6 : 2);

/** Squares the castling moves of `from` are written to ("king takes own rook" in Chess960). */
export const castleTargets = (legal: readonly Move[], from: Square | null): ReadonlySet<Square> =>
  new Set(
    from === null
      ? []
      : legal.filter((move) => move.from === from && isCastle(move)).map((move) => move.to),
  );

/** Where the king lands when that differs from the square the castle is written to. */
export const castleKingTargets = (legal: readonly Move[], from: Square | null): Square[] =>
  from === null
    ? []
    : legal
        .filter((move) => move.from === from && isCastle(move))
        .map(kingLanding)
        .filter((landing) => landing !== from);

export const destinationsOf = (legal: readonly Move[], from: Square | null): Square[] => {
  if (from === null) return [];
  const seen = new Set<Square>();
  for (const move of legal) if (move.from === from) seen.add(move.to);
  return [...seen];
};

const resolveMove = (ctx: InputContext, from: Square, to: Square): InputEffect => {
  let candidates = ctx.legal.filter((move) => move.from === from && move.to === to);
  if (candidates.length === 0) {
    const via = castleTargetViaRook(ctx, from, to);
    if (via !== null)
      candidates = ctx.legal.filter((move) => move.from === from && move.to === via);
  }
  if (candidates.length === 0) {
    // Chess960: the king's landing square also names the castle when no plain king step goes there.
    candidates = ctx.legal.filter(
      (move) => move.from === from && isCastle(move) && kingLanding(move) === to,
    );
  }
  const first = candidates[0];
  if (first === undefined) return { kind: "illegal", from, to };
  if (first.promotion === 0) return { kind: "move", move: first };
  if (ctx.autoQueen) {
    const queen = candidates.find((move) => move.promotion === QUEEN);
    if (queen) return { kind: "move", move: queen };
  }
  return { kind: "promote", from, to: first.to, moves: candidates };
};

export const pressSquare = (state: InputState, square: Square, ctx: InputContext): InputResult => {
  const { selected } = state;
  if (
    selected !== null &&
    selected !== square &&
    (castleTargetViaRook(ctx, selected, square) !== null ||
      castleTargets(ctx.legal, selected).has(square))
  ) {
    return { state: { ...state, drag: null, focus: square }, effect: NONE };
  }
  if (ownsSquare(ctx, square) && ctx.legal.some((move) => move.from === square)) {
    const wasSelected = selected === square;
    return {
      state: {
        selected: square,
        drag: { from: square, active: false, wasSelected },
        focus: square,
      },
      effect: wasSelected ? NONE : { kind: "select", square },
    };
  }
  return { state: { ...state, drag: null, focus: square }, effect: NONE };
};

export const startDrag = (state: InputState): InputState =>
  state.drag === null || state.drag.active
    ? state
    : { ...state, drag: { ...state.drag, active: true } };

const afterMove = (state: InputState, effect: InputEffect): InputResult => {
  if (effect.kind === "move" || effect.kind === "promote") {
    return { state: { ...state, selected: null, drag: null }, effect };
  }
  return { state: { ...state, drag: null }, effect };
};

export const releaseSquare = (
  state: InputState,
  square: Square | null,
  ctx: InputContext,
): InputResult => {
  const { drag, selected } = state;
  if (drag !== null) {
    const dropped = square !== null && square !== drag.from;
    if (dropped) {
      const effect = resolveMove(ctx, drag.from, square);
      if (effect.kind === "illegal") return { state: { ...state, drag: null }, effect };
      return afterMove(state, effect);
    }
    if (!drag.active && drag.wasSelected && square === drag.from) {
      return { state: { ...state, selected: null, drag: null }, effect: { kind: "deselect" } };
    }
    return { state: { ...state, drag: null }, effect: NONE };
  }
  if (selected !== null && square !== null) {
    const effect = resolveMove(ctx, selected, square);
    if (effect.kind === "illegal") {
      return { state: { ...state, selected: null }, effect: { kind: "deselect" } };
    }
    return afterMove(state, effect);
  }
  return { state, effect: NONE };
};

export const activateSquare = (
  state: InputState,
  square: Square,
  ctx: InputContext,
): InputResult => {
  const pressed = pressSquare(state, square, ctx);
  const released = releaseSquare(pressed.state, square, ctx);
  return released.effect.kind === "none"
    ? { state: released.state, effect: pressed.effect }
    : released;
};

export const cancelInput = (state: InputState): InputState => ({ ...state, drag: null });

export const escapeInput = (state: InputState): { state: InputState; handled: boolean } =>
  state.selected === null && state.drag === null
    ? { state, handled: false }
    : { state: { ...state, selected: null, drag: null }, handled: true };

export const withFocus = (state: InputState, focus: Square): InputState => ({ ...state, focus });
