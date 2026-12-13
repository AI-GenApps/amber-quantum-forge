import { tileName } from "../a11y/labels";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Glyph } from "../art/glyphs";
import { ScreenHeader } from "../components/ScreenHeader";
import { streakOf } from "../daily/daily";
import { t } from "../strings";

const fmt = (value: number): string => value.toLocaleString("en-US");

export function StatsScreen() {
  const { services } = useApp();
  const save = useSave();
  const streak = streakOf(save.daily, services.today());
  const rows: ReadonlyArray<readonly [string, string, string]> = [
    ["played", t("screen.stats.played"), fmt(save.gamesPlayed)],
    ["best", t("screen.stats.best"), fmt(save.bestScore)],
    ["swipes", t("screen.stats.swipes"), fmt(save.totalSwipes)],
    ["dailies", t("screen.stats.dailies"), fmt(Object.keys(save.daily).length)],
    ["streak", t("screen.stats.streak"), fmt(streak.current)],
    ["bestStreak", t("screen.stats.bestStreak"), fmt(streak.best)],
  ];
  return (
    <main class="tt-screen tt-stats-screen" data-screen="stats">
      <ScreenHeader title={t("screen.stats.title")} />
      {save.gamesPlayed === 0 ? <p class="tt-muted">{t("screen.stats.empty")}</p> : null}
      <section class="tt-find" aria-label={t("screen.stats.find")}>
        {save.bestTier > 0 ? (
          <div
            class="tt-find-glyph"
            style={{
              "--tt-bg": `var(--tt-tile-${save.bestTier})`,
              color: `var(--tt-ink-${save.bestTier})`,
            }}
          >
            <Glyph tier={save.bestTier} />
          </div>
        ) : null}
        <div>
          <p class="tt-stat-label">{t("screen.stats.find")}</p>
          <p class="tt-big" data-stat="find">
            {save.bestTier > 0 ? tileName(save.bestTier) : t("screen.stats.none")}
          </p>
        </div>
      </section>
      <dl class="tt-stat-grid">
        {rows.map(([id, label, value]) => (
          <div key={id} class="tt-stat" data-stat={id}>
            <dt class="tt-stat-label">{label}</dt>
            <dd class="tt-stat-value">{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
