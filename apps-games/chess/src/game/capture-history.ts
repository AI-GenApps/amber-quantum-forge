import {
  type Color,
  type HistoryEntry,
  MoveFlag,
  parseFen,
  pieceType,
  WHITE,
} from "@web-games/chess-core";

export interface CapturedPiece {
  readonly by: Color;
  readonly type: number;
}

export const capturedPiecesIn = (
  initialFen: string,
  history: readonly HistoryEntry[],
): CapturedPiece[] => {
  const initial = parseFen(initialFen);
  if (!initial.ok) return [];
  let position = initial.position;
  const captures: CapturedPiece[] = [];

  for (const entry of history) {
    if (entry.move.flags & MoveFlag.Capture) {
      const square =
        entry.move.flags & MoveFlag.EnPassant
          ? entry.move.to + (position.turn === WHITE ? -8 : 8)
          : entry.move.to;
      const piece = position.board[square] ?? 0;
      if (piece !== 0) captures.push({ by: position.turn, type: pieceType(piece) });
    }
    const next = parseFen(entry.fen);
    if (next.ok) position = next.position;
  }

  return captures;
};

export const createCaptureHistoryCache = (initialFen: string) => {
  let keyCache: string | null = null;
  let capturesCache: readonly CapturedPiece[] = [];
  return (history: readonly HistoryEntry[]): readonly CapturedPiece[] => {
    const key = history
      .map(({ move, hash }) => `${move.from},${move.to},${move.promotion},${move.flags},${hash}`)
      .join(";");
    if (key !== keyCache) {
      capturesCache = capturedPiecesIn(initialFen, history);
      keyCache = key;
    }
    return capturesCache;
  };
};
