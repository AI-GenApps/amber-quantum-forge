import { FACES, positionLabel } from "@web-games/two-player-core/games/2-mystery-faces";
import { FaceArt } from "./FaceArt";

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
  onCard(face: number): void;
}

/** The 5 by 6 table of faces, upright, each card labelled A1 to E6 for its place. */
export function FaceGrid({
  seat,
  layout,
  lit,
  marked,
  tappable,
  cardW,
  cardH,
  onCard,
}: FaceGridProps) {
  return (
    <div
      class="mf-grid"
      data-testid={`mf-grid-${seat}`}
      style={{ gridTemplateColumns: `repeat(5, ${cardW}px)`, gridAutoRows: `${cardH}px` }}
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
            aria-label={`Card ${positionLabel(position)}${out ? ", ruled out" : ""}${marked === id ? ", chosen" : ""}`}
            aria-pressed={marked === id}
            disabled={!tappable}
            onClick={() => onCard(id)}
          >
            <FaceArt face={face} index={id} size={Math.max(24, cardH - 4)} />
            <span class="mf-card__tag">{positionLabel(position)}</span>
            {out ? <span class="mf-card__cross" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
}
