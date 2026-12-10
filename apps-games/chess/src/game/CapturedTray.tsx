import {
  BISHOP,
  type Color,
  KNIGHT,
  makePiece,
  opposite,
  PAWN,
  type Position,
  pieceColor,
  pieceType,
  QUEEN,
  ROOK,
} from "@web-games/chess-core";
import { pieceNoun } from "../a11y/labels";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import type { BoardStyle } from "../board/themes";
import { t } from "../strings";

const ORDER = [QUEEN, ROOK, BISHOP, KNIGHT, PAWN] as const;
const START_COUNTS: Readonly<Record<number, number>> = {
  [PAWN]: 8,
  [KNIGHT]: 2,
  [BISHOP]: 2,
  [ROOK]: 2,
  [QUEEN]: 1,
};
const VALUES: Readonly<Record<number, number>> = {
  [PAWN]: 1,
  [KNIGHT]: 3,
  [BISHOP]: 3,
  [ROOK]: 5,
  [QUEEN]: 9,
};

export interface Captured {
  readonly type: number;
  readonly count: number;
}

export const capturedBy = (position: Position, by: Color): Captured[] => {
  const lost = opposite(by);
  const present: Record<number, number> = {};
  for (const piece of position.board) {
    if (piece !== 0 && pieceColor(piece) === lost) {
      present[pieceType(piece)] = (present[pieceType(piece)] ?? 0) + 1;
    }
  }
  return ORDER.map((type) => ({
    type,
    count: Math.max(0, (START_COUNTS[type] ?? 0) - (present[type] ?? 0)),
  })).filter((entry) => entry.count > 0);
};

export const materialOf = (position: Position, color: Color): number => {
  let total = 0;
  for (const piece of position.board) {
    if (piece !== 0 && pieceColor(piece) === color) total += VALUES[pieceType(piece)] ?? 0;
  }
  return total;
};

export interface CapturedTrayProps {
  readonly position: Position;
  readonly by: Color;
  readonly style: BoardStyle;
}

export function CapturedTray({ position, by, style }: CapturedTrayProps) {
  const captured = capturedBy(position, by);
  const lead = materialOf(position, by) - materialOf(position, opposite(by));
  const label =
    captured.length === 0
      ? t("captured.none")
      : t("captured.list", {
          list: captured.map((entry) => `${entry.count} ${pieceNoun(entry.type)}`).join(", "),
        });
  return (
    <div
      class="ch-captured"
      role="img"
      aria-label={label}
      data-captured-by={by}
      data-count={captured.length}
    >
      {captured.flatMap((entry) =>
        Array.from({ length: entry.count }, (_, index) => (
          <svg
            key={`${entry.type}-${index}`}
            viewBox="0 0 100 100"
            width={20}
            height={20}
            aria-hidden="true"
          >
            <PieceGlyph
              piece={makePiece(opposite(by), entry.type)}
              paint={style.pieces}
              x={0}
              y={0}
              thick={style.highContrast}
            />
          </svg>
        )),
      )}
      {lead > 0 ? <span class="ch-lead">+{lead}</span> : null}
    </div>
  );
}
