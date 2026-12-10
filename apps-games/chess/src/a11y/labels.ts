import {
  BISHOP,
  type Color,
  KING,
  KNIGHT,
  type Move,
  MoveFlag,
  PAWN,
  type Piece,
  type PieceType,
  type Position,
  pieceAt,
  pieceColor,
  pieceType,
  QUEEN,
  ROOK,
  type Square,
  squareName,
  WHITE,
} from "@web-games/chess-core";
import { t } from "../strings";

export const pieceNoun = (type: number): string => {
  switch (type as PieceType) {
    case PAWN:
      return t("piece.pawn");
    case KNIGHT:
      return t("piece.knight");
    case BISHOP:
      return t("piece.bishop");
    case ROOK:
      return t("piece.rook");
    case QUEEN:
      return t("piece.queen");
    case KING:
      return t("piece.king");
    default:
      return "";
  }
};

export const colorNoun = (color: Color): string =>
  color === WHITE ? t("color.white") : t("color.black");

export const colorTitle = (color: Color): string =>
  color === WHITE ? t("color.whiteTitle") : t("color.blackTitle");

export const pieceCode = (piece: Piece): string =>
  `${pieceColor(piece) === WHITE ? "w" : "b"}${"_pnbrqk"[pieceType(piece)] ?? "_"}`;

export const squareLabel = (square: Square, piece: Piece): string =>
  piece === 0
    ? t("board.squareEmpty", { square: squareName(square) })
    : t("board.squareLabel", {
        square: squareName(square),
        color: colorNoun(pieceColor(piece)),
        piece: pieceNoun(pieceType(piece)),
      });

export const spokenMove = (
  position: Position,
  move: Move,
  suffix: "check" | "checkmate" | null,
): string => {
  const mover = pieceAt(position.board, move.from);
  const noun = pieceNoun(pieceType(mover));
  const target = squareName(move.to);
  let text: string;
  if (move.flags & MoveFlag.Castle) {
    text = move.to > move.from ? t("say.castleShort") : t("say.castleLong");
  } else if (move.flags & (MoveFlag.Capture | MoveFlag.EnPassant)) {
    text = t("say.capture", { piece: noun, square: target });
  } else {
    text = t("say.move", { piece: noun, square: target });
  }
  if (move.promotion !== 0) text = t("say.promote", { text, piece: pieceNoun(move.promotion) });
  if (suffix === "check") text = t("say.check", { text });
  if (suffix === "checkmate") text = t("say.checkmate", { text });
  return text;
};
