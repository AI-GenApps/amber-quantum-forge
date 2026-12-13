import { getPersona, type PersonaId, timeControlKey } from "@web-games/chess-core";
import { Button } from "@web-games/kit";
import { ArtImage } from "../art/ArtImage";
import { PORTRAIT_SLOTS } from "../art/slots";
import { useFlourish } from "../motion/hooks";
import type { PlayerNames } from "../save/types";
import { t } from "../strings";
import { AppSheet } from "../ui/AppSheet";
import { CrownBadge } from "./CrownBadge";
import type { Crowns } from "./crowns";
import { bestCrownLabel, crownLabel, crownReason } from "./crowns-ui";
import type { FinishedView } from "./view-types";

export interface ResultSheetProps {
  readonly open: boolean;
  readonly finished: FinishedView | null;
  readonly vsAi: boolean;
  readonly humanWhite: boolean;
  readonly opponent?: PersonaId | null;
  /** The best crown stored for this bot (after this game), shown under this game's award. */
  readonly best?: Crowns | null;
  /** Pass and Play names to announce the winner by; null keeps "White wins" / "Black wins". */
  readonly names?: PlayerNames | null;
  readonly onRematch: () => void;
  readonly onNew: () => void;
  readonly onShare: () => void;
  readonly onHome: () => void;
  readonly onClose: () => void;
}

export const resultTitle = (
  finished: FinishedView,
  vsAi: boolean,
  humanWhite: boolean,
  names: PlayerNames | null = null,
): string => {
  if (finished.token === "1/2-1/2") return t("result.draw");
  if (!vsAi && names !== null) {
    return t("result.nameWins", { name: finished.token === "1-0" ? names[0] : names[1] });
  }
  if (!vsAi) return finished.token === "1-0" ? t("result.whiteWins") : t("result.blackWins");
  const won = finished.token === (humanWhite ? "1-0" : "0-1");
  return won ? t("result.youWon") : t("result.youLost");
};

export const deltaText = (delta: number): string => (delta > 0 ? `+${delta}` : String(delta));

const isWin = (finished: FinishedView | null, vsAi: boolean, humanWhite: boolean): boolean =>
  finished !== null &&
  finished.token !== "1/2-1/2" &&
  (!vsAi || finished.token === (humanWhite ? "1-0" : "0-1"));

function CrownsBlock({ finished }: { readonly finished: FinishedView }) {
  const { crowns } = finished;
  if (crowns == null) return null;
  const reason = crownReason({
    crowns,
    hintsUsed: finished.hintsUsed ?? 0,
    undosUsed: finished.undosUsed ?? 0,
    assisted: finished.assisted === true,
  });
  return (
    <div
      class="ch-crowns-block"
      data-result-crowns={crowns.tier}
      data-result-gold={crowns.gold}
      data-new={finished.newBest === true ? "true" : "false"}
    >
      <CrownBadge crowns={crowns} />
      <p class="ch-crowns-label" data-crowns-label="true">
        {crownLabel(crowns)}
      </p>
      <p class="ch-crowns-reason" data-crowns-reason="true">
        {reason}
      </p>
      {finished.newBest === true ? (
        <span class="ch-crowns-new" data-new-best="true">
          {t("crown.newBest")}
        </span>
      ) : null}
    </div>
  );
}

/** "Best crown against Pip: Platinum crown", unless this game just set it (New best! says so). */
function BestCrownLine(props: {
  readonly opponent: PersonaId;
  readonly best: Crowns;
  readonly finished: FinishedView;
}) {
  if (props.best.tier === "none" || props.finished.newBest === true) return null;
  return (
    <p class="ch-crowns-best" data-best-crown={props.best.tier} data-best-gold={props.best.gold}>
      <CrownBadge crowns={props.best} size="small" />
      <span>{bestCrownLabel(getPersona(props.opponent).name, props.best)}</span>
    </p>
  );
}

export function ResultSheet(props: ResultSheetProps) {
  const { finished } = props;
  const won = isWin(finished, props.vsAi, props.humanWhite);
  const flourish = useFlourish<HTMLDivElement>(props.open && won);
  if (finished === null) return null;
  const title = resultTitle(finished, props.vsAi, props.humanWhite, props.names ?? null);
  return (
    <AppSheet
      open={props.open}
      onClose={props.onClose}
      title={title}
      dismissOnBackdrop={false}
      class="ch-result"
    >
      {props.vsAi && props.opponent ? (
        <div class="ch-avatar ch-avatar-large" data-result-portrait={props.opponent}>
          <ArtImage slot={PORTRAIT_SLOTS[props.opponent]} fill />
        </div>
      ) : null}
      <div class="ch-flourish" data-flourish={won ? "win" : "none"} ref={flourish}>
        <p class="ch-body" data-result-reason={finished.reason}>
          {t(`reason.${finished.reason}`)}
        </p>
        <p class="ch-muted" data-result-moves={finished.moves}>
          {t("result.moves", { count: finished.moves })}
        </p>
        {finished.timeControl === null ? null : (
          <p class="ch-muted" data-result-time={timeControlKey(finished.timeControl)}>
            {t("result.time", { control: timeControlKey(finished.timeControl) })}
          </p>
        )}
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
      </div>
      {props.vsAi ? <CrownsBlock finished={finished} /> : null}
      {props.vsAi && props.opponent && props.best ? (
        <BestCrownLine opponent={props.opponent} best={props.best} finished={finished} />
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
