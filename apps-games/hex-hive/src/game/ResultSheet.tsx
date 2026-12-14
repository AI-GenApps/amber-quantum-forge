import { tierName } from "@web-games/hex-hive-core";
import { Button, plural, Sheet } from "@web-games/kit";
import { Bee } from "../art/Bee";
import { t } from "../strings";
import type { Outcome } from "./session";
import { shareText } from "./shareText";
import { useShare } from "./useShare";

function Badges({ outcome }: { outcome: Outcome }) {
  return (
    <ul class="hh-badges">
      {outcome.newBestScore ? <li>{t("game.newBestScore")}</li> : null}
      {outcome.newBestTier ? <li>{t("game.newBestTier")}</li> : null}
      {outcome.mode === "daily" ? (
        <li>
          {t("game.streak", { count: outcome.streak })} {plural(outcome.streak, "day", "days")}
        </li>
      ) : null}
    </ul>
  );
}

export interface ResultSheetProps {
  readonly outcome: Outcome;
  readonly onAgain: () => void;
  readonly onHome: () => void;
}

/** Game over: the result, what is new, share text, and the way on. */
export function ResultSheet({ outcome, onAgain, onHome }: ResultSheetProps) {
  const share = useShare();
  return (
    <Sheet
      open
      onClose={onHome}
      title={t("game.overTitle")}
      variant="modal"
      dismissOnBackdrop={false}
    >
      <Bee pose="encouraging" />
      <p class="hh-body">
        {t("game.overBody", {
          tier: tierName(outcome.bestTier),
          tierNumber: outcome.bestTier,
          score: outcome.score.toLocaleString("en-US"),
          moves: outcome.moves,
        })}
      </p>
      <Badges outcome={outcome} />
      {outcome.mode === "daily" ? (
        <p class="hh-body">{t("game.dailyResult", { date: outcome.date ?? "" })}</p>
      ) : null}
      <div class="hh-actions">
        <Button variant="secondary" onClick={() => void share(shareText(outcome))}>
          {t("common.share")}
        </Button>
        {outcome.mode === "classic" ? <Button onClick={onAgain}>{t("game.again")}</Button> : null}
        <Button variant={outcome.mode === "classic" ? "ghost" : "primary"} onClick={onHome}>
          {t("common.home")}
        </Button>
      </div>
    </Sheet>
  );
}

export interface WinSheetProps {
  readonly outcome: Pick<Outcome, "mode" | "date" | "score" | "bestTier" | "moves" | "won">;
  readonly onKeepPlaying: () => void;
}

/** Shown once, when the Queen is made; play goes on afterwards. */
export function WinSheet({ outcome, onKeepPlaying }: WinSheetProps) {
  const share = useShare();
  return (
    <Sheet open onClose={onKeepPlaying} title={t("game.winTitle")} variant="modal">
      <Bee pose="crowned" />
      <p class="hh-body">{t("game.winBody")}</p>
      <div class="hh-actions">
        <Button variant="secondary" onClick={() => void share(shareText(outcome))}>
          {t("common.share")}
        </Button>
        <Button onClick={onKeepPlaying}>{t("game.resume")}</Button>
      </div>
    </Sheet>
  );
}
