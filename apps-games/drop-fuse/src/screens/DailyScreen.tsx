import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/env";
import { useProfile } from "../app/hooks";
import { tierName } from "../board/tiers";
import { ScreenHeader } from "../components/ScreenHeader";
import { dailyStatus, liveStreak } from "../state/daily";
import { t } from "../strings";

/** Today's seeded board: one attempt, a streak, and (G4) the leaderboard. */
export function DailyScreen() {
  const { services, router, feedback } = useApp();
  const profile = useProfile();
  const today = services.today();
  const status = dailyStatus(profile, today);
  const { app } = profile;

  const play = (): void => {
    feedback.emit("button");
    if (services.runs.startDaily() !== null) router.push("game", { mode: "daily" });
  };

  return (
    <Screen name="daily" class="df-screen">
      <ScreenHeader title={t("daily.title")} />
      <div class="df-scroll">
        <p class="df-body">{t("daily.intro")}</p>
        <p class="df-eyebrow" data-testid="daily-date">
          {t("daily.date", { date: today })}
        </p>
        {status.kind === "done" ? (
          <Card tone="raised" title={t("daily.doneTitle")}>
            <p class="df-body" data-testid="daily-done">
              {t("daily.doneBody", { score: status.score, name: tierName(status.best) })}
            </p>
          </Card>
        ) : (
          <Button variant="primary" size="large" fullWidth onClick={play}>
            {status.kind === "playing" ? t("daily.resume") : t("daily.start")}
          </Button>
        )}
        <Card>
          <dl class="df-rows">
            <div class="df-row">
              <dt>{t("daily.streak")}</dt>
              <dd>{t("daily.streakDays", { n: liveStreak(profile, today) })}</dd>
            </div>
            <div class="df-row">
              <dt>{t("daily.streakBest")}</dt>
              <dd>{t("daily.streakDays", { n: app.streak.best })}</dd>
            </div>
            <div class="df-row">
              <dt>{t("daily.played")}</dt>
              <dd>{app.dailiesPlayed}</dd>
            </div>
          </dl>
        </Card>
        <p class="df-muted">{t("daily.rules")}</p>
      </div>
    </Screen>
  );
}
