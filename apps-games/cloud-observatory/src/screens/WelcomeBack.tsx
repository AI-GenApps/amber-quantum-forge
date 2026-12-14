import {
  formatDuration,
  formatNumber,
  type ResumeSummary,
} from "@web-games/cloud-observatory-core";
import { recordGameEvent } from "@web-games/kit";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { useApp } from "../app/context";
import { Btn } from "../components/Btn";
import { ManagedSheet } from "../components/ManagedSheet";
import { useCountUp } from "../motion/useCountUp";
import { t } from "../strings";
import { Rooftop } from "../ui/Rooftop";
import { returnDetails } from "./returnVisit";

export interface WelcomeBackProps {
  summary: ResumeSummary | null;
  onClose: () => void;
  onBuild: (id: string) => void;
}

export function WelcomeBack({ summary, onClose, onBuild }: WelcomeBackProps) {
  const { session, feedback, uiFrames, reducedMotion, now } = useApp();
  const shown = useRef<ResumeSummary | null>(null);
  const opened = useRef(0);
  const visit = useMemo(
    () => summary && returnDetails(summary, session.snapshot().profile),
    [summary, session],
  );
  useEffect(() => {
    if (!visit || !summary || shown.current === summary) return;
    shown.current = summary;
    opened.current = now();
    feedback.sfx("welcome");
    recordGameEvent("return_summary_shown", visit.fields);
  }, [visit, summary, feedback, now]);
  const gained = useCountUp(summary?.gained ?? 0, reducedMotion, uiFrames);
  const suggestion = visit?.suggestion;
  function finish(build: boolean) {
    if (!visit || !summary) return;
    const elapsed = shown.current === summary ? now() - opened.current : 0;
    const dwell = elapsed < 2000 ? "under_2s" : elapsed < 10000 ? "2s_to_10s" : "over_10s";
    if (build && suggestion) {
      onBuild(suggestion.id);
      recordGameEvent("return_build_opened", { instrument: suggestion.id, dwell });
    } else {
      onClose();
      recordGameEvent("return_summary_dismissed", { ...visit.fields, dwell });
    }
  }
  return (
    <ManagedSheet
      variant="modal"
      class="co-return"
      open={summary !== null}
      title={t("welcome.title")}
      onClose={() => finish(false)}
    >
      {summary && visit ? (
        <div class="co-stack" data-sheet="welcome-back">
          <div class="co-return__letter">
            <Rooftop />
            {!reducedMotion && <span class="co-return__trail" aria-hidden="true" />}
            <p class="co-return__note">
              {t(visit.note)}
              <span>{t("welcome.signature")}</span>
            </p>
          </div>
          <p class="co-big co-return__amount" data-gained={summary.gained}>
            <span class="co-sr-only">
              {t("welcome.gained", { amount: formatNumber(summary.gained) })}
            </span>
            <span aria-hidden="true">{t("welcome.gained", { amount: formatNumber(gained) })}</span>
          </p>
          <div class="co-return__details">
            <p>{t("welcome.away", { time: formatDuration(summary.awaySeconds) })}</p>
            <p>{t("welcome.efficiency", { percent: Math.round(summary.efficiency * 100) })}</p>
            {summary.capped ? <p>{t("welcome.capped")}</p> : null}
          </div>
          {suggestion && (
            <Btn variant="secondary" fullWidth onClick={() => finish(true)}>
              {t("welcome.build", { name: suggestion.name })}
            </Btn>
          )}
          <Btn fullWidth onClick={() => finish(false)}>
            {t("welcome.continue")}
          </Btn>
        </div>
      ) : null}
    </ManagedSheet>
  );
}
