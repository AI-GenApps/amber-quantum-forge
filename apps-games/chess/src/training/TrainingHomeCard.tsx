import { Card } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Icon } from "../components/icons";
import { t } from "../strings";
import { dailyDone } from "./progress";
import { useTrainingSyncStart } from "./syncRuntime";

/** The Home entry below Puzzles; Classic and Studio Home each wrap it in their own look. */
function useTrainingCard() {
  useTrainingSyncStart();
  const { router, services } = useApp();
  const { training } = useSave();
  const done = dailyDone(training.daily, services.today()) !== null;
  const status = t(done ? "training.homeDailyDone" : "training.homeDailyOpen");
  return {
    done,
    status,
    label: t("training.homeLabel", { status }),
    open: () => router.push("training"),
  };
}

export function ClassicTrainingCard() {
  const card = useTrainingCard();
  return (
    <button
      type="button"
      class="ch-daily-btn ch-train-home"
      data-training-card="true"
      aria-label={card.label}
      onClick={card.open}
    >
      <Card tone="raised">
        <span class="ch-daily-inner">
          <span class="ch-daily-medallion" aria-hidden="true">
            <Icon name="hint" size={22} />
          </span>
          <span class="ch-daily-copy">
            <span class="ch-daily-head">
              <span class="ch-daily-title">{t("training.title")}</span>
              <Icon name="chevron" size={18} />
            </span>
            <span class="ch-muted">{t("training.homeHint")}</span>
            <span class="ch-muted" data-training-status={card.done ? "done" : "open"}>
              {card.status}
            </span>
          </span>
        </span>
      </Card>
    </button>
  );
}

export function StudioTrainingCard() {
  const card = useTrainingCard();
  return (
    <button
      type="button"
      class="studio-daily-button studio-training-button"
      data-training-card="true"
      aria-label={card.label}
      onClick={card.open}
    >
      <Card tone="raised">
        <span class="studio-daily-inner">
          <span class="studio-daily-mark" aria-hidden="true">
            <Icon name="hint" size={19} />
          </span>
          <span class="studio-daily-copy">
            <span class="studio-daily-title">{t("training.title")}</span>
            <span class="studio-daily-status">{t("training.homeHint")}</span>
            <span class="studio-daily-status" data-training-status={card.done ? "done" : "open"}>
              {card.status}
            </span>
          </span>
          <Icon name="chevron" size={17} />
        </span>
      </Card>
    </button>
  );
}
