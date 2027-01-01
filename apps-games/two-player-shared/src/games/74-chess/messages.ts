import { messages } from "../../i18n";

export const text = messages("games/74-chess/messages", {
  threefold: "Draw, same position thrice",
  fiftyMove: "Draw, fifty quiet moves",
  fewPieces: "Draw, too few pieces",
  stalemate: "Stalemate, draw",
  mateYou: "Checkmate, you win",
  mateBot: "Checkmate, bot wins",
  mate: "Checkmate, {name} wins",
  getReady: "Get ready",
  check: "Check! {status}",
  thinking: "Thinking...",
  board: "Chess board, {name} seat, White at the bottom",
  boardBlack: "Chess board, {name} seat, Black at the bottom",
  /** Read aloud for a square with a piece; `{side}` is `red` or `blue` below. */
  pieceAt: "{square}, {side} {piece}",
  red: "red",
  blue: "blue",
  pieces: { 1: "pawn", 2: "knight", 3: "bishop", 4: "rook", 5: "queen", 6: "king" },
  pickUp: "Pick up {piece}",
  moveTo: "Move to {square}",
  promote: "Promote the pawn to",
  promoteTo: "Promote to {piece}",
  castleMoved: "King or rook moved",
  castleCheck: "Can't castle in check",
  castleBlocked: "Castle path blocked",
  castleAttacked: "King path under attack",
});
