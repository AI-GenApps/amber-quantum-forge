import { LeaderboardView } from "@web-games/arcade-online";
import { ELEMENTS } from "@web-games/element-forge-core";
import { Button, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useAppSave, useToday } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { currentStreak, dailyOf, dailyState, startDaily } from "../state/progress";
import { t } from "../strings";

function Row({ label, value }: { readonly label: string; readonly value: string | number }) {
  return (
    <div class="ef-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** One shared board per UTC day, one attempt. */
export function DailyScreen() {
  const env = useApp();
  const save = useAppSave();
  const today = useToday();
  const state = dailyState(save, today);
  const record = dailyOf(save, today);

  const open = (): void => {
    env.store.update((current) => startDaily(current, today));
    env.router.push("game", { mode: "daily" });
  };

  return (
    <Screen name="daily">
      <div class="ef-col">
        <ScreenHeader title={t("daily.title")} />
        <section class="ef-section">
          <h2>{t("daily.today", { date: today })}</h2>
          <p>{t("daily.intro")}</p>
          <p class="ef-muted">{t("daily.noUndo")}</p>
        </section>
        {state === "done" && record ? (
          <section class="ef-section" data-daily-result="true">
            <h2>{t("daily.done")}</h2>
            <p>
              {t("daily.result", {
                score: record.score,
                name: ELEMENTS[record.tier]?.name ?? "",
                moves: record.moveCount,
              })}
            </p>
            {record.status === "gave-up" ? <p class="ef-muted">{t("daily.gaveUp")}</p> : null}
            <Button variant="secondary" onClick={open}>
              {t("daily.view")}
            </Button>
          </section>
        ) : (
          <Button size="large" fullWidth onClick={open}>
            {state === "playing" ? t("daily.resume") : t("daily.play")}
          </Button>
        )}
        <dl class="ef-list">
          <Row label={t("daily.streak")} value={currentStreak(save.streak, today)} />
          <Row label={t("daily.bestStreak")} value={save.streak.best} />
          <Row label={t("daily.played")} value={save.stats.dailiesPlayed} />
          <Row label={t("daily.best")} value={save.stats.dailyBest} />
        </dl>
        {env.online?.configured ? <LeaderboardView online={env.online} date={today} /> : null}
      </div>
    </Screen>
  );
}
