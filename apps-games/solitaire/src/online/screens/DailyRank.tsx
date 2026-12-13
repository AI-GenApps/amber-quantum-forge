import type { VariantId } from "@web-games/solitaire-core";
import { useEnv } from "../../app/AppContext";
import { useSignalValue } from "../hooks";
import { resultKey } from "../outbox";

/** One line under a solved daily deal: its leaderboard rank, or that the result is waiting to be sent. */
export function DailyRank({
  date,
  variant,
}: {
  readonly date: string;
  readonly variant: VariantId;
}) {
  const { online } = useEnv();
  const outbox = useSignalValue(online.outbox.state);
  if (!online.configured) return null;
  const key = resultKey(date, variant);
  const sent = outbox.sent[key];
  const queued = outbox.queued.some((row) => resultKey(row.date, row.variant) === key);
  if (sent !== undefined) {
    return (
      <p class="muted" data-testid="daily-rank">
        {sent.rank === null ? "On the leaderboard." : `Leaderboard rank ${sent.rank}.`}
      </p>
    );
  }
  if (queued) {
    return (
      <p class="muted" data-testid="daily-queued">
        {outbox.phase === "offline" || outbox.phase === "error"
          ? "Result saved. It is sent when you are online."
          : "Sending your result..."}
      </p>
    );
  }
  return null;
}
