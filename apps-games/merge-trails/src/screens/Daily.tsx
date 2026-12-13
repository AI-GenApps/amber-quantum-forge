import { LeaderboardView } from "@web-games/arcade-online";
import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { untilNextDaily } from "../copy/text";
import { attemptOn, dailyStatus } from "../save/persist";

export function DailyScreen() {
  const { router, feedback, services, online } = useApp();
  const profile = useProfile();
  const today = services.today();
  const status = dailyStatus(profile, today);
  const attempt = attemptOn(profile, today);
  const { daily } = profile.progress;
  // A synced save can say today was played on another device; then only the totals are known.
  const score = attempt?.done ? attempt.score : daily.lastDate === today ? daily.lastScore : 0;
  return (
    <Screen name="daily" class="mt-screen">
      <ScreenHeader title="Daily Trail" />
      <Card title={today} tone="raised">
        <p>
          Everyone gets the same 5×5 board today: stones, ice, one lock and its key. One attempt a
          day, and no undo.
        </p>
        {status === "done" ? (
          <>
            <p class="mt-big" data-testid="daily-score">
              Today: {score} points
            </p>
            <p class="mt-muted">
              Played. The next board comes in {untilNextDaily(services.clock.now())}.
            </p>
          </>
        ) : (
          <Button
            size="large"
            fullWidth
            onClick={() => {
              feedback.emit({ type: "button" });
              router.push("game", { kind: "daily" });
            }}
          >
            {status === "playing" ? "Continue today's board" : "Play today's board"}
          </Button>
        )}
      </Card>
      {online.configured ? (
        <Card title="Today's leaderboard">
          <LeaderboardView online={online} date={today} />
        </Card>
      ) : null}
      <Card title="Your trail">
        <dl class="mt-facts">
          <dt>Streak</dt>
          <dd>{daily.streak} days</dd>
          <dt>Best score</dt>
          <dd>{daily.bestScore}</dd>
          <dt>Boards played</dt>
          <dd>{daily.played}</dd>
        </dl>
      </Card>
    </Screen>
  );
}
