import { Card, Screen } from "@web-games/kit";
import { LEVEL_COUNT, totalStars } from "@web-games/merge-trails-core";
import { useProfile } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";

export function StatsScreen() {
  const { progress } = useProfile();
  const cleared = progress.levels.filter((level) => level.stars > 0).length;
  const threeStars = progress.levels.filter((level) => level.stars === 3).length;
  const { endless, daily } = progress;
  return (
    <Screen name="stats" class="mt-screen">
      <ScreenHeader title="Stats" />
      <Card title="Campaign">
        <dl class="mt-facts">
          <dt>Levels cleared</dt>
          <dd>
            {cleared} of {LEVEL_COUNT}
          </dd>
          <dt>Stars</dt>
          <dd>
            {totalStars(progress)} of {LEVEL_COUNT * 3}
          </dd>
          <dt>Three-star levels</dt>
          <dd>{threeStars}</dd>
        </dl>
      </Card>
      <Card title="Endless">
        <dl class="mt-facts">
          <dt>Games finished</dt>
          <dd>{endless.games}</dd>
          <dt>Best score</dt>
          <dd>{endless.bestScore}</dd>
          <dt>Best tile</dt>
          <dd>{endless.bestTier}</dd>
        </dl>
      </Card>
      <Card title="Daily Trail">
        <dl class="mt-facts">
          <dt>Boards played</dt>
          <dd>{daily.played}</dd>
          <dt>Streak</dt>
          <dd>{daily.streak}</dd>
          <dt>Best score</dt>
          <dd>{daily.bestScore}</dd>
        </dl>
      </Card>
    </Screen>
  );
}
