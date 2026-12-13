import { Button, Sheet, StarRating } from "@web-games/kit";
import { MEDALLIONS } from "@web-games/solitaire-core";
import { DailyRank } from "../online/screens/DailyRank";
import { formatTime, type WinSummary } from "./engine";

export interface WinSheetProps {
  readonly open: boolean;
  readonly summary: WinSummary;
  readonly shareLabel: string | null;
  readonly onShare: () => void;
  readonly onNewDeal: () => void;
  readonly onHome: () => void;
  readonly onDaily: (() => void) | null;
}

const UNLOCK_KIND = { table: "table theme", back: "card back", face: "card face" } as const;

export function WinSheet({
  open,
  summary,
  shareLabel,
  onShare,
  onNewDeal,
  onHome,
  onDaily,
}: WinSheetProps) {
  const medallion = summary.daily?.event?.medallion ?? null;
  const medallionName = MEDALLIONS.find((entry) => entry.days === medallion)?.name ?? null;
  return (
    <Sheet
      open={open}
      onClose={onHome}
      title={summary.dailyDate ? "Daily deal won" : "Deal won"}
      variant="modal"
      dismissOnBackdrop={false}
      class="win-sheet"
    >
      <div class="win-stars" data-testid="win-stars">
        <StarRating value={summary.stars} label={`${summary.stars} of 3 stars`} />
      </div>
      <dl class="win-stats">
        <div>
          <dt>Moves</dt>
          <dd data-testid="win-moves">{summary.moves}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTime(summary.seconds)}</dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>{summary.score}</dd>
        </div>
      </dl>
      <p class="win-note">
        {summary.starsAdded > 0
          ? `+${summary.starsAdded} ${summary.starsAdded === 1 ? "star" : "stars"} collected. ${summary.totalStars} in total.`
          : "You have already won this deal, so no new stars this time."}
        {summary.hints > 0 ? ` Hints used: ${summary.hints}.` : ""}
      </p>
      {summary.unlocks.map((unlock) => (
        <p class="win-unlock" key={unlock.id}>
          Unlocked: {unlock.name} ({UNLOCK_KIND[unlock.kind]})
        </p>
      ))}
      {summary.daily?.kind === "daily" ? (
        <p class="win-daily" data-testid="win-streak">
          Daily streak: {summary.streak} {summary.streak === 1 ? "day" : "days"}
          {medallionName ? `. ${medallionName} medallion earned.` : ""}
        </p>
      ) : null}
      {summary.daily?.kind === "daily" && summary.dailyDate ? (
        <DailyRank date={summary.dailyDate} variant={summary.variant} />
      ) : null}
      {summary.daily?.kind === "archive" ? (
        <p class="win-daily">Archive deal solved. Archive wins do not extend the streak.</p>
      ) : null}
      <div class="win-actions">
        <Button variant="primary" fullWidth onClick={onNewDeal}>
          New deal
        </Button>
        <Button variant="secondary" fullWidth onClick={onShare}>
          {shareLabel ?? "Share result"}
        </Button>
        {onDaily ? (
          <Button variant="secondary" fullWidth onClick={onDaily}>
            Daily deals
          </Button>
        ) : null}
        <Button variant="ghost" fullWidth onClick={onHome}>
          Home
        </Button>
      </div>
    </Sheet>
  );
}
