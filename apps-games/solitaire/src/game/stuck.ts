import type { GameState, Move, StuckGate, StuckKind } from "@web-games/solitaire-core";

export interface StuckHelp {
  readonly kind: StuckKind;
  readonly text: string;
  /** The stock move the banner offers, or null when only Undo, Hint and New deal can help. */
  readonly action: Move | null;
  readonly actionLabel: string;
}

/**
 * Closing the prompt lasts until the next table, foundation or cell move. Drawing, turning the
 * waste over or dealing a row does not bring it back, so it cannot nag from one draw to the next.
 */
export const keepsDismissal = (m: Move): boolean => m.kind === "draw" || m.kind === "recycle";

export const HOPELESS_TEXT = "No moves lead to a win from here. Undo, or start a new deal.";
export const UNCLEAR_TEXT = "No obvious moves left. Try Hint, Undo, or a new deal.";
export const DEAL_TEXT = "No obvious moves. Deal a new row from the stock.";
export const DRAW_TEXT = "No obvious moves on the table. Draw from the stock.";
export const RECYCLE_TEXT = "No obvious moves on the table. Turn the waste back over.";

/** What the prompt says once the check has settled. `gate` is the cheap check that let it through. */
export const stuckHelp = (state: GameState, gate: StuckGate, kind: StuckKind): StuckHelp => {
  if (kind === "hopeless") {
    return { kind, text: HOPELESS_TEXT, action: null, actionLabel: "" };
  }
  if (kind === "unclear" || gate.stock === null) {
    return { kind: "unclear", text: UNCLEAR_TEXT, action: null, actionLabel: "" };
  }
  if (state.options.variant === "spider") {
    return { kind, text: DEAL_TEXT, action: gate.stock, actionLabel: "Deal" };
  }
  const recycle = gate.stock.kind === "recycle";
  return {
    kind,
    text: recycle ? RECYCLE_TEXT : DRAW_TEXT,
    action: gate.stock,
    actionLabel: recycle ? "Turn over" : "Draw",
  };
};
