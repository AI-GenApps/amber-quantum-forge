import { Card, Screen } from "@web-games/kit";
import { useProfile } from "../app/hooks";
import { tierName } from "../board/tiers";
import { ScreenHeader } from "../components/ScreenHeader";
import { TierLadder } from "../howto/HowToScreen";
import { t } from "../strings";

export function StatsScreen() {
  const { save, app } = useProfile();
  const rows: Array<[string, string | number]> = [
    [t("stats.games"), save.gamesPlayed],
    [t("stats.bestScore"), save.bestScore],
    [t("stats.highestTier"), save.highestTier > 0 ? tierName(save.highestTier) : t("stats.none")],
    [t("stats.longestChain"), save.longestChain],
    [t("stats.dailies"), app.dailiesPlayed],
    [t("stats.streak"), app.streak.count],
    [t("stats.streakBest"), app.streak.best],
    [
      t("stats.lastDaily"),
      save.daily
        ? t("stats.lastDailyValue", { date: save.daily.date, score: save.daily.score })
        : t("stats.none"),
    ],
  ];
  return (
    <Screen name="stats" class="df-screen">
      <ScreenHeader title={t("stats.title")} />
      <div class="df-scroll">
        <Card tone="raised">
          <dl class="df-rows">
            {rows.map(([label, value]) => (
              <div key={label} class="df-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <h2 class="df-subtitle">{t("stats.tiersTitle")}</h2>
        <TierLadder reached={save.highestTier} />
      </div>
    </Screen>
  );
}
