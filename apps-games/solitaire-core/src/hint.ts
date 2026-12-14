import { applyMove, legalMoves } from "./game";
import { solveState } from "./solver";
import type { GameState, Move } from "./types";
import { classifyMove } from "./useful";

export type HintReason =
  | "foundation"
  | "reveal"
  | "empty-column"
  | "build"
  | "free-cell"
  | "draw"
  | "deal"
  | "recycle"
  | "shuffle"
  | "foundation-back";

export interface Hint {
  readonly move: Move;
  readonly reason: HintReason;
  readonly text: string;
  readonly proven: boolean;
}

export const HINT_TEXT: Readonly<Record<HintReason, string>> = {
  foundation: "Send this card up to its foundation.",
  reveal: "Moving this uncovers a face-down card.",
  "empty-column": "Use the empty column for this card.",
  build: "This builds on a matching card.",
  "free-cell": "Park this card in a free cell.",
  draw: "Turn over more cards from the stock.",
  deal: "Deal a new row from the stock.",
  recycle: "Turn the waste back into the stock.",
  shuffle: "Only sideways moves are left. Undo may help.",
  "foundation-back": "Bring this card back down to the tableau.",
};

export const HINT_BUDGET = 20000;

const reasonFor = (state: GameState, m: Move): HintReason => {
  switch (m.kind) {
    case "wf":
    case "tf":
    case "cf":
      return "foundation";
    case "ft":
      return "foundation-back";
    case "tc":
      return "free-cell";
    case "draw":
      return state.options.variant === "spider" ? "deal" : "draw";
    case "recycle":
      return "recycle";
    default:
      break;
  }
  if (m.kind === "tt") {
    const pile = state.tableau[m.from] as readonly number[];
    if (
      pile.length === (state.down[m.from] as number) + m.count &&
      (state.down[m.from] as number) > 0
    ) {
      return "reveal";
    }
  }
  const dest = state.tableau[m.to] as readonly number[];
  return dest.length === 0 ? "empty-column" : "build";
};

const RANK: Readonly<Record<HintReason, number>> = {
  foundation: 6,
  reveal: 5,
  build: 4,
  "empty-column": 3,
  "free-cell": 2,
  deal: 1,
  draw: 1,
  recycle: 0,
  shuffle: -0.5,
  "foundation-back": -1,
};

const fallbackReason = (state: GameState, m: Move, previous: GameState | null): HintReason => {
  const reason = reasonFor(state, m);
  if (reason === "foundation-back" || m.kind === "draw" || m.kind === "recycle") return reason;
  return classifyMove(state, m, previous) === "shuffle" ? "shuffle" : reason;
};

const fallback = (state: GameState, previous: GameState | null): Hint | null => {
  let best: Hint | null = null;
  for (const m of legalMoves(state, true)) {
    if (applyMove(state, m) === null) continue;
    const reason = fallbackReason(state, m, previous);
    if (best === null || RANK[reason] > RANK[best.reason]) {
      best = { move: m, reason, text: HINT_TEXT[reason], proven: false };
    }
  }
  return best;
};

export const hint = (
  state: GameState,
  budget: number = HINT_BUDGET,
  previous: GameState | null = null,
): Hint | null => {
  const solved = solveState(state, { budget });
  const first = solved.status === "winnable" ? solved.moves[0] : undefined;
  if (first !== undefined) {
    const reason = reasonFor(state, first);
    return { move: first, reason, text: HINT_TEXT[reason], proven: true };
  }
  return fallback(state, previous);
};
