import { PROGRESSIVE_STEPS, TRAINING_TIERS } from "@web-games/chess-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { DailyLeaderboardSlot } from "./DailyLeaderboardSlot";
import { dailyDone, dateKey, liveStreak } from "./progress";
import { useTrainingSyncStart } from "./syncRuntime";
import { TIER_KEYS } from "./tiers";
import { useUploadStatus } from "./UploadStatus";

export function TrainingHubScreen() {
  useTrainingSyncStart();
  const { router, services } = useApp();
  const { training } = useSave();
  const today = services.today();
  const upload = useUploadStatus(dateKey(today));
  const done = dailyDone(training.daily, today);
  const streak = liveStreak(training.daily, today);
  const step = PROGRESSIVE_STEPS[training.progressive.step] ?? PROGRESSIVE_STEPS[0];
  return (
    <Screen name="training" class="ch-screen ch-train-hub">
      <ScreenHeader title={t("training.title")} />
      <p class="ch-muted ch-train-intro">{t("training.intro")}</p>

      <Card tone="raised" class="ch-train-card" title={t("training.daily")}>
        <div data-train-card="daily">
          <p class="ch-muted">{t("training.dailyHint")}</p>
          <p class="ch-train-line" data-daily-status={done === null ? "open" : "done"}>
            {done === null
              ? t("training.dailyOpen")
              : t("training.dailyDone", {
                  accuracy: done.accuracy,
                  seconds: Math.round(done.durationMs / 1000),
                })}
          </p>
          {upload === null ? null : (
            <p class="ch-muted" data-upload-status={upload.key} aria-live="polite">
              {upload.text}
            </p>
          )}
          <p class="ch-train-line ch-train-streak" data-streak={streak}>
            <Icon name="flame" size={18} />{" "}
            {streak > 0
              ? t("training.dailyStreak", { count: streak })
              : t("training.dailyNoStreak")}
          </p>
          <div class="ch-train-card-actions">
            <Button
              variant={done === null ? "primary" : "secondary"}
              fullWidth
              onClick={() => router.push("trainingRun", { mode: "daily" })}
            >
              {done === null ? t("training.dailyPlay") : t("training.dailyReplay")}
            </Button>
            <DailyLeaderboardSlot />
          </div>
        </div>
      </Card>

      <Card tone="raised" class="ch-train-card" title={t("training.progressive")}>
        <div data-train-card="progressive">
          <p class="ch-muted">{t("training.progressiveHint")}</p>
          <p class="ch-train-line" data-progressive-step={training.progressive.step + 1}>
            {t("training.progressiveStep", {
              step: training.progressive.step + 1,
              total: PROGRESSIVE_STEPS.length,
            })}
          </p>
          <p class="ch-muted">
            {t("training.progressiveMeta", {
              pieces: step?.pieces ?? 0,
              seconds: step?.studySeconds ?? 0,
            })}
            {" · "}
            {t("training.progressiveBest", { step: training.progressive.best + 1 })}
          </p>
          <div class="ch-train-card-actions">
            <Button
              variant="primary"
              fullWidth
              onClick={() => router.push("trainingRun", { mode: "progressive" })}
            >
              {t("training.progressivePlay", { step: training.progressive.step + 1 })}
            </Button>
          </div>
        </div>
      </Card>

      <Card title={t("training.classic")} class="ch-train-card">
        <p class="ch-muted">{t("training.classicHint")}</p>
        <ul class="ch-train-tiers" data-train-card="classic">
          {TRAINING_TIERS.map((config) => {
            const best = training.classicBest[config.tier];
            const name = t(TIER_KEYS[config.tier]);
            return (
              <li key={config.tier}>
                <button
                  type="button"
                  class="ch-train-tier"
                  data-tier={config.tier}
                  aria-label={t("training.playTier", { tier: name })}
                  onClick={() => router.push("trainingRun", { mode: "classic", tier: config.tier })}
                >
                  <span class="ch-train-tier-copy">
                    <span class="ch-train-tier-name">{name}</span>
                    <span class="ch-muted">
                      {t("training.tierMeta", {
                        min: config.minPieces,
                        max: config.maxPieces,
                        seconds: config.studySeconds,
                      })}
                    </span>
                  </span>
                  <span class="ch-train-tier-best" data-best={best ?? ""}>
                    {best === undefined
                      ? t("training.notPlayed")
                      : t("training.best", { accuracy: best })}
                  </span>
                  <Icon name="chevron" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </Screen>
  );
}
