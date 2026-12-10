import { Button } from "@web-games/kit";
import { t } from "../strings";
import { AppSheet } from "../ui/AppSheet";
import type { FinishedView } from "./view-types";

export interface ResultSheetProps {
  readonly open: boolean;
  readonly finished: FinishedView | null;
  readonly vsAi: boolean;
  readonly humanWhite: boolean;
  readonly onRematch: () => void;
  readonly onNew: () => void;
  readonly onShare: () => void;
  readonly onHome: () => void;
  readonly onClose: () => void;
}

export const resultTitle = (finished: FinishedView, vsAi: boolean, humanWhite: boolean): string => {
  if (finished.token === "1/2-1/2") return t("result.draw");
  if (!vsAi) return finished.token === "1-0" ? t("result.whiteWins") : t("result.blackWins");
  const won = finished.token === (humanWhite ? "1-0" : "0-1");
  return won ? t("result.youWon") : t("result.youLost");
};

export const deltaText = (delta: number): string => (delta > 0 ? `+${delta}` : String(delta));

export function ResultSheet(props: ResultSheetProps) {
  const { finished } = props;
  if (finished === null) return null;
  const title = resultTitle(finished, props.vsAi, props.humanWhite);
  return (
    <AppSheet
      open={props.open}
      onClose={props.onClose}
      title={title}
      dismissOnBackdrop={false}
      class="ch-result"
    >
      <p class="ch-body" data-result-reason={finished.reason}>
        {t(`reason.${finished.reason}`)}
      </p>
      <p class="ch-muted" data-result-moves={finished.moves}>
        {t("result.moves", { count: finished.moves })}
      </p>
      {props.vsAi ? (
        finished.rated && finished.ratingDelta !== null && finished.rating !== null ? (
          <p class="ch-rating-line" data-result-rating={finished.rating}>
            {t("result.rating", {
              rating: finished.rating,
              delta: deltaText(finished.ratingDelta),
            })}
          </p>
        ) : (
          <p class="ch-muted" data-result-casual="true">
            {t("result.casual")}
          </p>
        )
      ) : null}
      <div class="ch-stack">
        <Button variant="primary" onClick={props.onRematch}>
          {t("result.rematch")}
        </Button>
        <Button variant="secondary" onClick={props.onNew}>
          {t("result.newGame")}
        </Button>
        <Button variant="secondary" onClick={props.onShare}>
          {t("result.sharePgn")}
        </Button>
        <Button variant="ghost" onClick={props.onHome}>
          {t("common.home")}
        </Button>
      </div>
    </AppSheet>
  );
}
