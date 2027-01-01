import { FACES, positionLabel } from "@web-games/two-player-core/games/2-mystery-faces";
import { fill } from "../../i18n";
import { FaceArt } from "./FaceArt";
import { text } from "./messages";

const cardText = (out: boolean, chosen: boolean) => {
  if (out) return chosen ? text.cardOutChosen : text.cardOut;
  return chosen ? text.cardChosen : text.card;
};

export interface FaceGridProps {
  seat: string;
  /** `layout[position]` is the id of the face on that card. */
  layout: readonly number[];
  /** Faces this seat's answers have not ruled out; the others dim. */
  lit: ReadonlySet<number>;
  /** The face marked with the green frame, if any. */
  marked: number | null;
  /** True when a tap on a card does something (pick and guess). */
  tappable: boolean;
  cardW: number;
  cardH: number;
  /** Six across and five down: the numbers run along the top, the letters down the side. */
  turned?: boolean;
  onCard(face: number): void;
}

/** The table of 30 faces, upright, each card labelled A1 to E6 for its place. */
export function FaceGrid({
  seat,
  layout,
  lit,
  marked,
  tappable,
  cardW,
  cardH,
  turned = false,
  onCard,
}: FaceGridProps) {
  return (
    <div
      class="mf-grid"
      data-testid={`mf-grid-${seat}`}
      style={{
        gridTemplateColumns: `repeat(${turned ? 6 : 5}, ${cardW}px)`,
        gridAutoRows: `${cardH}px`,
      }}
    >
      {layout.map((id, position) => {
        const face = FACES[id];
        if (!face) return null;
        const out = !lit.has(id);
        const state = marked === id ? "marked" : out ? "out" : "lit";
        return (
          <button
            key={position}
            type="button"
            class={`mf-card mf-card--${state}`}
            data-testid={`mf-card-${seat}-${position}`}
            data-face={id}
            data-state={state}
            aria-label={fill(cardText(out, marked === id), { card: positionLabel(position) })}
            aria-pressed={marked === id}
            disabled={!tappable}
            style={
              turned
                ? { gridColumn: Math.floor(position / 5) + 1, gridRow: (position % 5) + 1 }
                : {}
            }
            onClick={() => onCard(id)}
          >
            <FaceArt face={face} index={id} size={Math.max(24, Math.min(cardH - 4, cardW - 12))} />
            <span class="mf-card__tag">{positionLabel(position)}</span>
            {out ? <span class="mf-card__cross" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
}
