import { dailyTheme, formatDate, objectiveGoal } from "@web-games/chess-core";
import { Button, Card, Screen, StarRating } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { selectDaily } from "../state/selectors";
import { t } from "../strings";

export function DailyScreen() {
  const { router, services } = useApp();
  const save = useSave();
  const today = services.today();
  const view = selectDaily(save, today);
  return (
    <Screen name="daily" class="ch-screen">
      <Backdrop slot="backdrop-tournament" />
      <ScreenHeader title={t("daily.title")} />
      <Card tone="raised" class="ch-daily-card">
        <div class="ch-daily-top">
          <ArtImage slot="daily-medallion" alt={t("daily.medallionAlt")} />
          <div class="ch-stack">
            <span class="ch-subtitle" data-daily-date={formatDate(today)}>
              {formatDate(today)}
            </span>
            <span data-daily-goal="true">{objectiveGoal(view.variant.objective)}</span>
            <span class="ch-muted" data-daily-theme="true">
              {t("daily.todayUses", { theme: dailyTheme(today) })}
            </span>
          </div>
        </div>
        {view.solved && view.result !== null ? (
          <p class="ch-solved-line" data-daily-solved="true">
            <Icon name="check" size={18} /> {t("daily.solvedToday")}{" "}
            <StarRating value={view.result.stars} />
          </p>
        ) : null}
        <Button
          variant="primary"
          size="large"
          fullWidth
          onClick={() => router.push("dailyPlay", { date: view.key })}
        >
          {view.solved ? t("daily.playAgain") : t("daily.play")}
        </Button>
      </Card>
      <Card title={t("daily.streakTitle")}>
        <p class="ch-streak" data-streak={view.streak}>
          <Icon name="flame" size={20} />{" "}
          {view.streak > 0 ? t("daily.streak", { count: view.streak }) : t("daily.noStreak")}
        </p>
        <p class="ch-muted">{t("daily.longest", { count: view.longest })}</p>
        <p class="ch-muted" data-freeze={view.freezeAvailable ? "ready" : "used"}>
          {view.freezeAvailable ? t("daily.freezeReady") : t("daily.freezeUsed")}
        </p>
      </Card>
      <Card title={t("daily.medallions")}>
        <ul class="ch-medallions">
          {view.medallions.map((medallion) => (
            <li
              key={medallion.days}
              class="ch-medallion"
              data-earned={medallion.earned ? "true" : "false"}
              aria-label={t(medallion.earned ? "daily.medallionEarned" : "daily.medallionLocked", {
                piece: medallion.piece,
                days: medallion.days,
              })}
            >
              <span class="ch-medallion-name">{medallion.piece}</span>
              <span class="ch-muted">{medallion.days}</span>
            </li>
          ))}
        </ul>
        {view.nextMedallion !== null ? (
          <p class="ch-muted">{t("daily.nextMedallion", { days: view.nextMedallion })}</p>
        ) : null}
      </Card>
      <Button variant="secondary" fullWidth onClick={() => router.push("archive")}>
        {t("daily.archive")}
      </Button>
    </Screen>
  );
}
