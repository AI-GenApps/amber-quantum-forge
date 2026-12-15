import {
  highestCleared,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  totalStars,
  WORLD_COUNT,
} from "@web-games/crowd-cannon-core";
import { Card, Screen } from "@web-games/kit";
import { useProfile } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { worldName } from "../game/launch";

export function StatsScreen() {
  const { progress } = useProfile();
  const cleared = progress.stars.filter((s) => s > 0).length;
  const threeStars = progress.stars.filter((s) => s === 3).length;
  const best = Math.max(0, ...Object.values(progress.dailyBestByDate));
  const owned = progress.champions.filter(Boolean).length;
  const built = Object.values(progress.buildings).reduce((sum, level) => sum + level, 0);
  return (
    <Screen name="stats" class="cc-page">
      <ScreenHeader title="Stats" />
      <div class="cc-columns">
        <Card title="Campaign">
          <ul class="cc-facts">
            <li>
              Stars <strong data-testid="stat-stars">{totalStars(progress)}</strong> of{" "}
              {LEVEL_COUNT * 3}
            </li>
            <li>
              Levels cleared <strong>{cleared}</strong> of {LEVEL_COUNT}
            </li>
            <li>
              Three-star levels <strong>{threeStars}</strong>
            </li>
            <li>
              Furthest level <strong>{highestCleared(progress)}</strong>
            </li>
            {Array.from({ length: WORLD_COUNT }, (_, w) => {
              const sum = progress.stars
                .slice(w * LEVELS_PER_WORLD, (w + 1) * LEVELS_PER_WORLD)
                .reduce((a, b) => a + b, 0);
              return (
                <li key={w}>
                  {worldName(w + 1)} <strong>{sum}</strong> of {LEVELS_PER_WORLD * 3}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Hill">
          <ul class="cc-facts">
            <li>
              Coins <strong>{progress.coins}</strong> · gems <strong>{progress.gems}</strong>
            </li>
            <li>
              Champions <strong>{owned}</strong> of 5
            </li>
            <li>
              Building levels <strong>{built}</strong> of{" "}
              {Object.keys(progress.buildings).length * 5}
            </li>
            <li>
              Daily streak <strong>{progress.dailyStreak}</strong>
            </li>
            <li>
              Best daily score <strong>{best}</strong>
            </li>
          </ul>
        </Card>
      </div>
    </Screen>
  );
}
