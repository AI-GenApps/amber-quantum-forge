import { formatDuration, getPersona, PERSONA_IDS, recordCount } from "@web-games/chess-core";
import { Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { selectStatistics } from "../state/selectors";
import { t } from "../strings";

export function StatisticsScreen() {
  const { services } = useApp();
  const stats = selectStatistics(useSave(), services.today());
  const times = Object.entries(stats.bestTimes)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 5);
  return (
    <Screen name="stats" class="ch-screen">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={t("stats.title")} />
      <Card tone="raised" title={t("stats.rating")}>
        <p class="ch-big" data-rating={stats.rating.rating}>
          {stats.rating.rating}
        </p>
        <p class="ch-muted">
          {t("stats.peak", { peak: stats.rating.peak, games: stats.rating.ratedGames })}
        </p>
      </Card>
      <Card title={t("stats.byOpponent")}>
        <table class="ch-table">
          <thead>
            <tr>
              <th scope="col">{t("stats.opponent")}</th>
              <th scope="col">{t("stats.wins")}</th>
              <th scope="col">{t("stats.draws")}</th>
              <th scope="col">{t("stats.losses")}</th>
            </tr>
          </thead>
          <tbody>
            {PERSONA_IDS.map((id) => {
              const record = stats.byOpponent[id];
              return (
                <tr key={id} data-opponent={id} data-games={recordCount(record)}>
                  <th scope="row">{getPersona(id).name}</th>
                  <td>{record.wins}</td>
                  <td>{record.draws}</td>
                  <td>{record.losses}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p class="ch-muted">{t("stats.passGames", { count: stats.passGames })}</p>
        <p class="ch-muted">{t("stats.longest", { count: stats.longestGame })}</p>
        <p class="ch-muted">
          {stats.fastestWin === null
            ? t("stats.noFastest")
            : t("stats.fastest", { count: stats.fastestWin })}
        </p>
      </Card>
      <Card title={t("stats.puzzles")}>
        <p data-total-stars={stats.totalStars}>
          {t("stats.totalStars", { count: stats.totalStars, max: stats.maxStars })}
        </p>
        <ul class="ch-list">
          {stats.chapters.map((chapter) => (
            <li key={chapter.id} data-chapter={chapter.id}>
              {t("stats.chapterLine", {
                name: chapter.name,
                solved: chapter.solved,
                stars: chapter.stars,
              })}
            </li>
          ))}
        </ul>
        {times.length > 0 ? (
          <>
            <h3 class="ch-subtitle">{t("stats.bestTimes")}</h3>
            <ul class="ch-list">
              {times.map(([id, seconds]) => (
                <li key={id}>{t("stats.timeLine", { id, time: formatDuration(seconds) })}</li>
              ))}
            </ul>
          </>
        ) : null}
      </Card>
      <Card title={t("stats.daily")}>
        <p>{t("stats.dailies", { count: stats.dailiesSolved, archive: stats.archiveSolved })}</p>
        <p data-current-streak={stats.currentStreak}>
          {t("stats.streaks", { current: stats.currentStreak, longest: stats.longestStreak })}
        </p>
        <p class="ch-muted">
          {t("stats.medallions", {
            list:
              stats.medallions
                .filter((m) => m.earned)
                .map((m) => m.piece)
                .join(", ") || t("stats.none"),
          })}
        </p>
      </Card>
    </Screen>
  );
}
