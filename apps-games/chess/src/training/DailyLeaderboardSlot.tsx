/**
 * Reserved for the Daily leaderboard button (milestone M10). It stays hidden until the online
 * board exists, so the Daily card needs no layout change when it arrives.
 */
export function DailyLeaderboardSlot() {
  return <div class="ch-train-leaderboard-slot" data-slot="daily-leaderboard" hidden />;
}
