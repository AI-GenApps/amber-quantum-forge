import { bookTiers, ELEMENT_COUNT, ELEMENTS } from "@web-games/element-forge-core";
import { Screen } from "@web-games/kit";
import { useAppSave } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

function Row({
  id,
  label,
  value,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: string | number;
}) {
  return (
    <div class="ef-row" data-stat={id}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function StatsScreen() {
  const { profile, stats } = useAppSave();
  return (
    <Screen name="stats">
      <div class="ef-col">
        <ScreenHeader title={t("stats.title")} />
        <dl class="ef-list">
          <Row id="best" label={t("stats.best")} value={profile.best} />
          <Row id="tier" label={t("stats.tier")} value={ELEMENTS[profile.bestTier]?.name ?? ""} />
          <Row id="games" label={t("stats.games")} value={profile.games} />
          <Row id="moves" label={t("stats.moves")} value={stats.moves} />
          <Row id="merges" label={t("stats.merges")} value={stats.merges} />
          <Row id="catalysts" label={t("stats.catalysts")} value={profile.catalysts} />
          <Row id="wins" label={t("stats.wins")} value={stats.wins} />
          <Row
            id="book"
            label={t("stats.book")}
            value={`${bookTiers(profile.book).length} / ${ELEMENT_COUNT}`}
          />
        </dl>
      </div>
    </Screen>
  );
}
