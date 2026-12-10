import {
  dailyPuzzle,
  dailyShareText,
  displayStreak,
  formatDate,
  type LocalDate,
  parseDate,
} from "@web-games/chess-core";
import { Button, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { PuzzlePlayer, type SolvedInfo } from "../puzzles/PuzzlePlayer";
import { t } from "../strings";

export function DailyPlayScreen({ date }: { readonly date: string }) {
  const { router, services, feedback } = useApp();
  const parsed: LocalDate | null = parseDate(date);
  if (parsed === null) {
    return (
      <Screen name="dailyPlay" class="ch-screen">
        <Backdrop slot="backdrop-tournament" />
        <ScreenHeader title={t("daily.invalid")} />
        <Button onClick={() => router.pop()}>{t("common.back")}</Button>
      </Screen>
    );
  }
  const variant = dailyPuzzle(parsed);
  const isToday = formatDate(services.today()) === date;
  return (
    <PuzzlePlayer
      puzzle={variant.puzzle}
      screen="dailyPlay"
      title={isToday ? t("daily.title") : t("daily.archiveTitle", { date })}
      backdrop="backdrop-tournament"
      onNext={null}
      onSolved={(attempt): SolvedInfo => {
        const { outcome } = services.state.finishDaily(parsed, {
          hints: attempt.hints,
          shownSolution: attempt.shownSolution,
          seconds: attempt.seconds,
        });
        const result = outcome.progress.results[date];
        const lines: string[] = [];
        const event = outcome.event;
        if (outcome.kind === "daily" && event !== null) {
          lines.push(
            t("daily.streak", { count: displayStreak(outcome.progress.streak, services.today()) }),
          );
          if (event.freezeUsed) lines.push(t("daily.freezeSpent"));
          if (event.medallion !== null) {
            feedback.emit("unlock");
            lines.push(t("daily.medallionNew", { days: event.medallion }));
          }
        }
        if (outcome.kind === "archive") lines.push(t("daily.archiveNoStreak"));
        const streak =
          outcome.kind === "daily"
            ? displayStreak(outcome.progress.streak, services.today())
            : null;
        return {
          lines,
          unlocks: [],
          shareText:
            result === undefined
              ? null
              : dailyShareText({
                  date: parsed,
                  stars: result.stars,
                  seconds: attempt.seconds,
                  objective: variant.objective,
                  streak,
                }),
        };
      }}
    />
  );
}
