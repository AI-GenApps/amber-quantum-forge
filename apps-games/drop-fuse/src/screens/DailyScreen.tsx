import { LeaderboardView, useSignalValue as useOnlineSignal } from "@web-games/arcade-online";
import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/env";
import { useProfile } from "../app/hooks";
import { tierName } from "../board/tiers";
import { ScreenHeader } from "../components/ScreenHeader";
import { dailyStatus, liveStreak } from "../state/daily";
import { t } from "../strings";

const streakText = (n: number): string =>
  t(n === 1 ? "daily.streakDay" : "daily.streakDays", { n });

/** Today's seeded board: one attempt, a streak and, when online play is configured, the leaderboard. */
export function DailyScreen() {
  const { services, router, feedback, online } = useApp();
  const submitted = useOnlineSignal(online.daily.state);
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
              <dd>{streakText(liveStreak(profile, today))}</dd>
            </div>
            <div class="df-row">
              <dt>{t("daily.streakBest")}</dt>
              <dd>{streakText(app.streak.best)}</dd>
            </div>
            <div class="df-row">
              <dt>{t("daily.played")}</dt>
              <dd>{app.dailiesPlayed}</dd>
            </div>
          </dl>
        </Card>
        {online.configured ? (
          <div data-testid="daily-leaderboard">
            {/* Re-read the board once a result of today was accepted by the server. */}
            <LeaderboardView
              key={`${submitted.lastResult?.date}:${submitted.lastResult?.score}`}
              online={online}
              date={today}
            />
          </div>
        ) : null}
        <p class="df-muted">{t("daily.rules")}</p>
      </div>
    </Screen>
  );
}
