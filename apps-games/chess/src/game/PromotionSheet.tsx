// biome-ignore-all lint/a11y/useSemanticElements: labelled group of buttons
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: labelled group of buttons
import {
  BISHOP,
  type Color,
  KNIGHT,
  type Move,
  makePiece,
  QUEEN,
  ROOK,
} from "@web-games/chess-core";
import { pieceNoun } from "../a11y/labels";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import type { BoardStyle } from "../board/themes";
import { t } from "../strings";
import { AppSheet } from "../ui/AppSheet";

const CHOICES = [QUEEN, ROOK, BISHOP, KNIGHT] as const;

export interface PromotionSheetProps {
  readonly open: boolean;
  readonly color: Color;
  readonly moves: readonly Move[];
  readonly style: BoardStyle;
  /** Black, face to face: the whole sheet is turned to face the player across the board. */
  readonly rotated?: boolean;
  readonly onPick: (move: Move) => void;
  readonly onClose: () => void;
}

export function PromotionSheet({
  open,
  color,
  moves,
  style,
  rotated = false,
  onPick,
  onClose,
}: PromotionSheetProps) {
  return (
    <AppSheet
      open={open}
      onClose={onClose}
      title={t("promotion.title")}
      variant="modal"
      {...(rotated ? { class: "ch-sheet-rotated" } : {})}
    >
      <div class="ch-promo" role="group" aria-label={t("promotion.title")}>
        {CHOICES.map((type) => {
          const move = moves.find((candidate) => candidate.promotion === type);
          if (move === undefined) return null;
          return (
            <button
              type="button"
              key={type}
              class="ch-promo-btn"
              data-promotion={type}
              aria-label={t("promotion.choose", { piece: pieceNoun(type) })}
              onClick={() => onPick(move)}
            >
              <svg viewBox="0 0 100 100" width={56} height={56} aria-hidden="true">
                <PieceGlyph
                  piece={makePiece(color, type)}
                  paint={style.pieces}
                  x={0}
                  y={0}
                  thick={style.highContrast}
                />
              </svg>
              <span class="ch-promo-name">{pieceNoun(type)}</span>
            </button>
          );
        })}
      </div>
    </AppSheet>
  );
}
