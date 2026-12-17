import type { SeatProps } from "../../catalog";
import type { PileAction, PileView } from "./pile";

/** One seat of the pile game: the heap as dots and three take buttons for the seat to move. */
export function PileSeat({ seat, view, submit, isBot, phase }: SeatProps<PileView, PileAction>) {
  const mine = view.turn === seat && view.winner === null && !isBot && phase === "playing";
  return (
    <div class="sandbox-pile" data-testid={`pile-${seat}`}>
      <p class="sandbox-pile__turn">
        {view.winner ? "Round over" : view.turn === seat ? "Your turn" : "Waiting"}
      </p>
      <p class="sandbox-pile__left" data-testid={`pile-left-${seat}`}>
        {view.left}
      </p>
      <svg class="sandbox-pile__dots" viewBox="0 0 150 30" aria-hidden="true">
        {Array.from({ length: view.left }, (_, i) => (
          <circle key={i} cx={5 + (i % 15) * 10} cy={15} r={4} class="sandbox-pile__dot" />
        ))}
      </svg>
      <div class="sandbox-pile__actions">
        {([1, 2, 3] as const).map((take) => (
          <button
            key={take}
            type="button"
            class="sandbox-pile__take"
            data-testid={`take-${seat}-${take}`}
            disabled={!mine || take > view.left}
            onClick={() => submit({ take })}
          >
            Take {take}
          </button>
        ))}
      </div>
    </div>
  );
}
