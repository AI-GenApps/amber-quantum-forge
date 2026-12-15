import { LeaderboardView } from "@web-games/arcade-online";
import {
  CHAMPION_INFO,
  dailyChampion,
  dailyCoins,
  dailySeed,
  generateDaily,
} from "@web-games/crowd-cannon-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { worldName } from "../game/launch";
import { attemptOn, DAILY_UNLOCK_LEVEL, dailyState } from "../save/actions";

/** The daily challenge: one scored try per UTC day and unlimited practice on the same board. */
export function DailyScreen() {
  const { router, services, feedback, online } = useApp();
  const profile = useProfile();
  const today = services.today();
  const state = dailyState(profile, today);
  const attempt = attemptOn(profile, today);
  const level = generateDaily(today);
  const champion = CHAMPION_INFO[dailyChampion(dailySeed(today)) - 1];
  const { progress } = profile;
  const reward = dailyCoins(
    Math.min(7, progress.dailyStreak + 1),
    progress.buildings.mint,
    progress.buildings.greenhouse,
  );
  const history = Object.entries(progress.dailyBestByDate).sort().reverse().slice(0, 7);
  const start = (scored: boolean): void => {
    feedback.emit("button");
    router.push("battle", { kind: "daily", scored });
  };
  return (
    <Screen name="daily" class="cc-page">
      <ScreenHeader title="Daily challenge" />
      <Card title={today}>
        {state === "locked" ? (
          <p data-testid="daily-locked">
            Clear level {DAILY_UNLOCK_LEVEL} to open the daily challenge.
          </p>
        ) : (
          <ul class="cc-facts">
            <li>
              World <strong>{worldName(level.world)}</strong>
            </li>
            <li>
              Spire strength <strong>{level.towerHits}</strong> · gates{" "}
              <strong>{level.gates.length}</strong>
            </li>
            <li>
              Champion of the day <strong>{champion?.name}</strong>
            </li>
            <li>
              Streak <strong>{progress.dailyStreak}</strong>{" "}
              {progress.dailyStreak === 1 ? "day" : "days"}
            </li>
            <li>
              Win reward <strong>{reward} coins</strong>
            </li>
          </ul>
        )}
        {state === "done" && attempt ? (
          <p data-testid="daily-result" class="cc-daily-result">
            {attempt.won
              ? `Cleared with a score of ${attempt.score}.`
              : "Missed today. Come back tomorrow."}
          </p>
        ) : null}
        {state === "playing" ? (
          <p class="cc-muted">
            Your scored try for today was started and is used up. Practice is unlimited.
          </p>
        ) : null}
        <div class="cc-stack">
          <Button size="large" fullWidth disabled={state !== "ready"} onClick={() => start(true)}>
            Play for score (one try)
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={state === "locked"}
            onClick={() => start(false)}
          >
            Practice (no rewards)
          </Button>
        </div>
      </Card>
      {history.length > 0 ? (
        <Card title="Your best scores">
          <ul class="cc-facts">
            {history.map(([date, score]) => (
              <li key={date}>
                {date} <strong>{score}</strong>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {online.configured ? <LeaderboardView online={online} date={today} /> : null}
    </Screen>
  );
}
