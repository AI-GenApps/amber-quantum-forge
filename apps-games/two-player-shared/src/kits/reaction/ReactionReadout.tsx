import { formatReaction, rateReaction } from "@web-games/two-player-core/kits/reaction";
import { reactionText } from "../messages/reaction";

export interface ReactionReadoutProps {
  /** Milliseconds from the cue to the press, or null before the seat has answered. */
  ms: number | null;
}

/** "243 ms" and a one-word rating, or a dash while there is nothing to show. */
export function ReactionReadout({ ms }: ReactionReadoutProps) {
  if (ms === null) {
    return (
      <p class="reaction-readout" data-testid="reaction-readout" data-rating="none">
        {/* english: a dash */}
        &mdash;
      </p>
    );
  }
  const rating = rateReaction(ms);
  return (
    <p class="reaction-readout" data-testid="reaction-readout" data-rating={rating}>
      <strong>{formatReaction(ms)}</strong> {reactionText.ratings[rating]}
    </p>
  );
}
