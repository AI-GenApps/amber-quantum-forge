import { addDays, formatDate } from "@web-games/chess-core";
import { Button, Card, Screen, Tabs } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave, useSignalValue } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { injectLeaderboardStyles } from "../theme/styles-leaderboard";
import { LeaderboardTable } from "./LeaderboardTable";
import { type BoardState, useLeaderboard } from "./leaderboardData";
import { dateKey } from "./progress";
import { useUploadStatus } from "./UploadStatus";

type Day = "today" | "yesterday";

function BoardBody({
  state,
  day,
  onRetry,
}: {
  readonly state: BoardState;
  readonly day: Day;
  readonly onRetry: () => void;
}) {
  const { online } = useApp();
  const profile = useSignalValue(online.profile);
  const pinned =
    state.status === "ready" && !state.board.entries.some((entry) => entry.you)
      ? state.board.you
      : null;
  const needsName = pinned !== null && profile.profile === null;
  // The pinned row has no username of its own: read it from the profile, once.
  useEffect(() => {
    if (needsName) void online.loadProfile();
  }, [needsName, online]);
  switch (state.status) {
    case "loading":
      return (
        <p class="ch-muted ch-lb-notice" data-lb-state="loading" role="status">
          {t("leaderboard.loading")}
        </p>
      );
    case "unavailable":
      return (
        <p class="ch-muted ch-lb-notice" data-lb-state="unavailable" role="status">
          {t("leaderboard.unavailable")}
        </p>
      );
    case "offline":
    case "error":
      return (
        <div class="ch-lb-problem">
          <p class="ch-muted ch-lb-notice" data-lb-state={state.status} role="status">
            {t(state.status === "offline" ? "leaderboard.offline" : "leaderboard.error")}
          </p>
          <Button variant="secondary" onClick={onRetry}>
            {t("leaderboard.retry")}
          </Button>
        </div>
      );
    default:
      break;
  }
  const { board } = state;
  if (board.entries.length === 0) {
    return (
      <p class="ch-muted ch-lb-notice" data-lb-state="empty">
        {t(day === "today" ? "leaderboard.empty" : "leaderboard.emptyYesterday")}
      </p>
    );
  }
  return (
    <LeaderboardTable
      entries={board.entries}
      pinned={pinned}
      ownName={profile.profile?.nickname ?? t("leaderboard.you")}
    />
  );
}

export function TrainingLeaderboardScreen() {
  const { router, services } = useApp();
  const { training } = useSave();
  const [day, setDay] = useState<Day>("today");
  const today = services.today();
  const date = formatDate(day === "today" ? today : addDays(today, -1));
  const { state, reload } = useLeaderboard(date);
  const waiting = useUploadStatus(day === "today" ? dateKey(today) : null);
  const played = training.daily.results[dateKey(today)] !== undefined;
  useEffect(() => void injectLeaderboardStyles(), []);
  return (
    <Screen name="trainingLeaderboard" class="ch-screen ch-lb">
      <ScreenHeader title={t("leaderboard.title")} />
      <p class="ch-muted ch-lb-intro">{t("leaderboard.intro")}</p>
      <Tabs
        label={t("leaderboard.tabs")}
        selected={day}
        onChange={(id) => setDay(id === "yesterday" ? "yesterday" : "today")}
        tabs={[
          { id: "today", label: t("leaderboard.today") },
          { id: "yesterday", label: t("leaderboard.yesterday") },
        ]}
      >
        <Card tone="raised" class="ch-lb-card">
          <div data-lb-day={day} data-lb-date={date}>
            {waiting === null || waiting.key === "done" ? null : (
              <p class="ch-lb-waiting" data-upload-status={waiting.key} aria-live="polite">
                {waiting.text}
              </p>
            )}
            <BoardBody state={state} day={day} onRetry={reload} />
          </div>
        </Card>
      </Tabs>
      {day === "today" && !played ? (
        <Button
          variant="primary"
          fullWidth
          onClick={() => router.push("trainingRun", { mode: "daily" })}
        >
          {t("leaderboard.playToday")}
        </Button>
      ) : null}
    </Screen>
  );
}
