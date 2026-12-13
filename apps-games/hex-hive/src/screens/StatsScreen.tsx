import { tierName } from "@web-games/hex-hive-core";
import { Card } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { Page } from "../components/Page";
import { useSignal } from "../state/signal";
import { t } from "../strings";

const number = (value: number): string => value.toLocaleString("en-US");

export function StatsScreen() {
  const { profile } = useApp();
  const { save, meta } = useSignal(profile.signal);
  const rows: ReadonlyArray<readonly [string, string]> = [
    [t("stats.games"), number(save.gamesPlayed)],
    [t("stats.bestScore"), number(save.bestScore)],
    [
      t("stats.bestTier"),
      save.bestTier > 0 ? `${tierName(save.bestTier)} (${save.bestTier})` : t("stats.none"),
    ],
    [t("stats.moves"), number(meta.totalMoves)],
    [t("stats.wins"), number(meta.wins)],
    [t("stats.streak"), number(save.streak.count)],
    [
      t("stats.lastDaily"),
      save.daily ? `${number(save.daily.score)} (${save.daily.date})` : t("stats.none"),
    ],
  ];
  return (
    <Page name="stats" title={t("stats.title")}>
      <Card>
        <dl class="hh-facts" data-testid="stats">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </Page>
  );
}
