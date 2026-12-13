import { useSignalValue } from "@web-games/arcade-online";
import { useApp } from "../app/env";
import { t } from "../strings";

/** One line under a finished daily: sent, waiting for the network, or refused. Hidden offline-only builds. */
export function DailySubmitNote({ date }: { readonly date: string | null }) {
  const { online } = useApp();
  const state = useSignalValue(online.daily.state);
  if (!online.configured || date === null) return null;
  const sent = state.lastResult;
  let text: string | null = null;
  if (sent !== null && sent.date === date) {
    text =
      sent.rank === null ? t("online.submittedNoRank") : t("online.submitted", { rank: sent.rank });
  } else if (state.lastRejected?.date === date) text = t("online.rejected");
  else if (state.pending > 0) text = t("online.queued");
  return text === null ? null : (
    <p class="df-note" role="status" data-testid="daily-submit-note">
      {text}
    </p>
  );
}
