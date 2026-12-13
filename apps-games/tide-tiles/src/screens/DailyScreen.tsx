import { LeaderboardView, SyncBadge } from "@web-games/arcade-online";
import { Button, Card } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useMeta, useSave } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { MedallionFallback } from "../art/Scenes";
import { ScreenHeader } from "../components/ScreenHeader";
import { dailyStatus, recentDays, streakOf } from "../daily/daily";
import { t } from "../strings";

/** Time to the next UTC midnight as "3 h 12 min". */
export const untilNextBoard = (now: Date): string => {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const minutes = Math.max(0, Math.ceil((next - now.getTime()) / 60_000));
  return t("screen.daily.next", { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
};

export function DailyScreen() {
  const { router, services, online } = useApp();
  const save = useSave();
  const meta = useMeta();
  const today = services.today();
  const status = dailyStatus(save, meta, today);
  const streak = streakOf(save.daily, today);
  const week = recentDays(save.daily, today, 7);
  return (
    <main class="tt-screen tt-daily" data-screen="daily">
      <ScreenHeader title={t("screen.daily.title")} onBack={() => router.pop()} />
      <div class="tt-daily-top">
        <ArtImage slot="daily-medallion" fallback={<MedallionFallback />} />
        <p class="tt-big" data-daily-date>
          {today}
        </p>
      </div>
      <Card tone="raised">
        {status.kind === "done" ? (
          <>
            <p class="tt-body" data-daily-status="done">
              {t("screen.daily.done", { score: status.score.toLocaleString("en-US") })}
            </p>
            <p class="tt-muted">{untilNextBoard(services.now())}</p>
            <Button fullWidth disabled>
              {t("screen.daily.played")}
            </Button>
          </>
        ) : (
          <>
            <p class="tt-body" data-daily-status={status.kind}>
              {status.kind === "inProgress"
                ? t("screen.daily.inProgress", { swipes: status.run.moves.length })
                : t("screen.daily.fresh")}
            </p>
            <p class="tt-muted">{t("screen.daily.rules")}</p>
            <Button
              size="large"
              fullWidth
              onClick={() => router.push("game", { mode: "daily", resume: true })}
            >
              {status.kind === "inProgress" ? t("screen.daily.continue") : t("screen.daily.play")}
            </Button>
          </>
        )}
      </Card>
      {online.configured ? (
        <section class="tt-daily-board" data-daily-leaderboard>
          <LeaderboardView online={online} date={today} />
          <SyncBadge online={online} />
        </section>
      ) : null}
      <section class="tt-streaks" aria-label={t("screen.daily.streak")}>
        <div class="tt-stat">
          <span class="tt-stat-label">{t("screen.daily.streak")}</span>
          <span class="tt-stat-value" data-streak="current">
            {streak.current}
          </span>
        </div>
        <div class="tt-stat">
          <span class="tt-stat-label">{t("screen.daily.bestStreak")}</span>
          <span class="tt-stat-value" data-streak="best">
            {streak.best}
          </span>
        </div>
      </section>
      <section>
        <h2 class="tt-subtitle">{t("screen.daily.week")}</h2>
        <ul class="tt-list tt-week">
          {week.map((day) => (
            <li key={day.date} class="tt-week-row" data-day={day.date}>
              <span>{day.date}</span>
              <span class="tt-week-score">
                {day.score === null ? t("screen.daily.noScore") : day.score.toLocaleString("en-US")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
