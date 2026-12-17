import type { MatchMode, Seat } from "@web-games/two-player-core";
import { sideName } from "./SeatOverlay";

export interface ScoreBadgeProps {
  seat: Seat;
  mode: MatchMode;
  score: number;
}

/** A seat's points in the centre strip. Seat 2's badge is turned so the player across reads it. */
export function ScoreBadge({ seat, mode, score }: ScoreBadgeProps) {
  return (
    <div class={`duo-badge duo-badge--${seat}`} data-testid={`score-${seat}`} data-score={score}>
      <span class="duo-badge__dot" aria-hidden="true" />
      <span class="duo-badge__name">{sideName(mode, seat)}</span>
      <span class="duo-badge__points">{score}</span>
    </div>
  );
}
