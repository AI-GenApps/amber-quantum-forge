import { Button } from "@web-games/kit";
import { deltaText } from "../../game/ResultSheet";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { type OnlineMatch, otherColor } from "../match-state";
import { nameOf, REASON_KEYS, resultTitle } from "./status";

export interface OnlineResultSheetProps {
  readonly open: boolean;
  readonly match: OnlineMatch;
  readonly onRematch: () => void;
  readonly onLobby: () => void;
  readonly onShare: () => void;
  readonly onHome: () => void;
  readonly onClose: () => void;
}

export function OnlineResultSheet({ open, match, ...actions }: OnlineResultSheetProps) {
  const me = match.yourColor;
  const delta = me === null || match.ratingChange === null ? null : match.ratingChange[me];
  const after = me === null || match.ratingAfter === null ? null : match.ratingAfter[me];
  const theirs = me === null ? null : otherColor(me);
  const theirOffer = theirs !== null && match.rematch.offeredBy === theirs;
  const myOffer = me !== null && match.rematch.offeredBy === me;
  const rematchLabel = theirOffer
    ? t("og.rematchAccept")
    : myOffer
      ? t("og.rematchSent")
      : t("og.rematch");
  return (
    <AppSheet
      open={open}
      onClose={actions.onClose}
      title={resultTitle(match)}
      dismissOnBackdrop={false}
      class="ch-result"
    >
      <div class="ch-flourish" data-flourish="none">
        <p class="ch-body" data-result-reason={match.reason ?? ""}>
          {match.reason === null ? "" : t(REASON_KEYS[match.reason])}
        </p>
        <p class="ch-muted" data-result-moves={match.moves.length}>
          {t("result.moves", { count: match.moves.length })}
        </p>
        {delta !== null && after !== null ? (
          <p class="ch-rating-line" data-result-rating={after} data-result-delta={delta}>
            {t("result.rating", { rating: after, delta: deltaText(delta) })}
          </p>
        ) : (
          <p class="ch-muted" data-result-casual="true">
            {match.status === "aborted" ? t("og.unrated") : t("result.casual")}
          </p>
        )}
        {theirOffer && theirs !== null ? (
          <p class="ch-muted" data-rematch-theirs="true">
            {t("og.rematchTheirs", { name: nameOf(match, theirs) })}
          </p>
        ) : null}
      </div>
      <div class="ch-stack">
        {match.status === "aborted" ? null : (
          <Button variant="primary" disabled={myOffer} onClick={actions.onRematch}>
            {rematchLabel}
          </Button>
        )}
        <Button variant="secondary" onClick={actions.onLobby}>
          {t("og.lobby")}
        </Button>
        <Button variant="secondary" onClick={actions.onShare}>
          {t("result.sharePgn")}
        </Button>
        <Button variant="ghost" onClick={actions.onHome}>
          {t("common.home")}
        </Button>
      </div>
    </AppSheet>
  );
}
