import { bookTiers, ELEMENT_COUNT, ELEMENTS } from "@web-games/element-forge-core";
import { Screen } from "@web-games/kit";
import { useAppSave } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

function Row({ label, value }: { readonly label: string; readonly value: string | number }) {
  return (
    <div class="ef-row">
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
          <Row label={t("stats.best")} value={profile.best} />
          <Row label={t("stats.tier")} value={ELEMENTS[profile.bestTier]?.name ?? ""} />
          <Row label={t("stats.games")} value={profile.games} />
          <Row label={t("stats.moves")} value={stats.moves} />
          <Row label={t("stats.merges")} value={stats.merges} />
          <Row label={t("stats.catalysts")} value={profile.catalysts} />
          <Row label={t("stats.wins")} value={stats.wins} />
          <Row
            label={t("stats.book")}
            value={`${bookTiers(profile.book).length} / ${ELEMENT_COUNT}`}
          />
        </dl>
      </div>
    </Screen>
  );
}
