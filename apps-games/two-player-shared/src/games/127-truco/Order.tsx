import { SETS, type TrucoView } from "@web-games/two-player-core/games/127-truco";
import { DECK40 } from "@web-games/two-player-core/kits/deck40";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { text } from "./messages";
import { cardLabel, isTop, skinOf } from "./words";

/** Every card in groups, strongest first. Looking changes nothing in the game. */
export function Order({ view, onClose }: { view: TrucoView; onClose(): void }) {
  const set = SETS[view.rules];
  const power = (id: number) => set.strength(id, view.vira);
  const groups = new Map<number, number[]>();
  for (let id = 0; id < DECK40; id++) {
    // The four top cards share the first row, strongest first, though none of them tie.
    const row = isTop(view, id) ? Number.MAX_SAFE_INTEGER : power(id);
    groups.set(
      row,
      [...(groups.get(row) ?? []), id].sort((a, b) => power(b) - power(a)),
    );
  }
  const ordered = [...groups].sort(([a], [b]) => b - a);
  return (
    <div
      class="tr-sheet"
      role="dialog"
      aria-label={text.order}
      data-testid="tr-sheet"
      data-rules={view.rules}
    >
      <header>
        <h2>
          {text.order}
          <small>{text.strongest}</small>
        </h2>
        <button type="button" class="duo-button tr-button" data-testid="tr-close" onClick={onClose}>
          {text.close}
        </button>
      </header>
      <ol>
        {ordered.map(([strength, cards]) => (
          <li key={strength}>
            {cards.map((id) => (
              <span key={id} role="img" aria-label={cardLabel(view, id)}>
                <DeckCard id={id} skin={skinOf(view)} top={isTop(view, id)} />
              </span>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}
