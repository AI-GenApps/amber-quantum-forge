import { makeCard } from "@web-games/solitaire-core";
import { CardFaceArt } from "../cards/CardFace";

export function MiniStack({ cards }: { cards: readonly (readonly [number, number])[] }) {
  return (
    <div class="mini-stack" aria-hidden="true">
      {cards.map(([suit, rank], index) => (
        <span key={`${suit}-${rank}`} class="mini-stack-card" style={{ top: `${index * 26}px` }}>
          <CardFaceArt card={makeCard(suit, rank)} largeIndex={false} />
        </span>
      ))}
    </div>
  );
}
