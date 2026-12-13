import { Button } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { Icon } from "../components/icons";
import { t } from "../strings";

/** The Daily card's button to the online leaderboard. */
export function DailyLeaderboardSlot() {
  const { router } = useApp();
  return (
    <div class="ch-train-leaderboard-slot" data-slot="daily-leaderboard">
      <Button
        variant="secondary"
        fullWidth
        onClick={() => router.push("trainingLeaderboard")}
        class="ch-train-leaderboard-button"
      >
        <span aria-hidden="true">
          <Icon name="stats" size={18} />
        </span>{" "}
        {t("leaderboard.open")}
      </Button>
    </div>
  );
}
