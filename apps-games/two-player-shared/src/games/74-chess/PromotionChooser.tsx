import type { Seat } from "@web-games/two-player-core";
import { fill } from "../../i18n";
import { PIECE_NAMES } from "./ChessBoard";
import type { ChessLayout } from "./geometry";
import { text } from "./messages";
import { PieceIcon } from "./PieceGlyph";
import type { PendingPromotion } from "./useChessInput";

/** The four pieces a pawn may become, in the order the chooser lists them. */
const PROMOTION_PIECES = [5, 4, 3, 2] as const;

const BUTTON = 56;
const GAP = 6;
const WIDTH = PROMOTION_PIECES.length * BUTTON + (PROMOTION_PIECES.length - 1) * GAP;

export interface PromotionChooserProps {
  seat: Seat;
  layout: ChessLayout;
  /** Display column and row of the destination square. */
  display: { x: number; y: number };
  pending: PendingPromotion;
  onChoose(piece: number): void;
}

/** Four 56 pt buttons right above the destination square, or just below it when there is no room. */
export function PromotionChooser({ seat, layout, display, onChoose }: PromotionChooserProps) {
  const centre = layout.left + (display.x + 0.5) * layout.square;
  const left = Math.min(Math.max(4, centre - WIDTH / 2), layout.width - WIDTH - 4);
  const above = layout.boardTop + display.y * layout.square - BUTTON - GAP - 4;
  const top = above >= 2 ? above : layout.boardTop + (display.y + 1) * layout.square + GAP;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form chrome to a four button popup
    <div
      class="chs-promo"
      data-testid={`chs-promo-${seat}`}
      role="group"
      aria-label={text.promote}
      style={{ left: `${left}px`, top: `${top}px`, width: `${WIDTH}px` }}
    >
      {PROMOTION_PIECES.map((piece) => (
        <button
          key={piece}
          type="button"
          class="chs-promo__piece"
          data-testid={`chs-promo-${seat}-${PIECE_NAMES[piece]}`}
          aria-label={fill(text.promoteTo, { piece: text.pieces[piece] })}
          onClick={() => onChoose(piece)}
        >
          <PieceIcon type={piece} seat={seat} />
        </button>
      ))}
    </div>
  );
}
