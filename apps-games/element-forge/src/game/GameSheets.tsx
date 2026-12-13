import { ELEMENT_COUNT, ELEMENTS } from "@web-games/element-forge-core";
import { Button, Modal } from "@web-games/kit";
import { Swatch } from "../components/Swatch";
import { t } from "../strings";
import type { GameResult } from "./types";

const EMBERS = [6, 18, 31, 44, 57, 70, 83, 94];

export interface ResultSheetProps {
  readonly open: boolean;
  readonly result: GameResult | null;
  readonly daily: boolean;
  readonly onClose: () => void;
  readonly onShare: () => void;
  readonly onAgain: () => void;
  readonly onHome: () => void;
}

/** End of a game: the best element, the score, a share button and the way on. */
export function ResultSheet({
  open,
  result,
  daily,
  onClose,
  onShare,
  onAgain,
  onHome,
}: ResultSheetProps) {
  if (!result) return null;
  const title =
    result.kind === "ended"
      ? t("game.endedTitle")
      : daily
        ? t("game.dailyDoneTitle")
        : t("game.overTitle");
  return (
    <Modal open={open} onClose={onClose} title={title} dismissOnBackdrop={false}>
      <div class="ef-result" data-result={result.kind}>
        <div class="ef-embers" aria-hidden="true">
          {EMBERS.map((x) => (
            <i key={x} style={{ "--x": x }} />
          ))}
        </div>
        <Swatch tier={result.tier} />
        <p>{t("game.reached", { name: ELEMENTS[result.tier]?.name ?? "" })}</p>
        <p class="ef-result__score" data-result-score="true">
          {t("game.finalScore", { score: result.score })}
        </p>
        <p class="ef-muted">{t("game.finalMoves", { moves: result.moves })}</p>
        <p class="ef-muted">
          {t("game.foundCount", { count: result.found, total: ELEMENT_COUNT })}
        </p>
        {result.newBest ? <p>{t("game.newBest")}</p> : null}
        {daily ? <p class="ef-muted">{t("game.comeBack")}</p> : null}
        <div class="ef-actions">
          <Button variant="secondary" onClick={onShare}>
            {t("game.share")}
          </Button>
          {daily ? null : <Button onClick={onAgain}>{t("game.playAgain")}</Button>}
          <Button variant={daily ? "primary" : "secondary"} onClick={onHome}>
            {t("common.home")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export interface WinSheetProps {
  readonly open: boolean;
  readonly onKeepGoing: () => void;
}

export function WinSheet({ open, onKeepGoing }: WinSheetProps) {
  return (
    <Modal open={open} onClose={onKeepGoing} title={t("game.winTitle")}>
      <div class="ef-result">
        <div class="ef-embers" aria-hidden="true">
          {EMBERS.map((x) => (
            <i key={x} style={{ "--x": x }} />
          ))}
        </div>
        <Swatch tier={ELEMENT_COUNT - 1} />
        <p>{t("game.winBody")}</p>
        <Button fullWidth onClick={onKeepGoing}>
          {t("game.keepGoing")}
        </Button>
      </div>
    </Modal>
  );
}

export interface EndSheetProps {
  readonly open: boolean;
  readonly daily: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

export function EndSheet({ open, daily, onClose, onConfirm }: EndSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title={t("game.endTitle")}>
      <p class="ef-body">{daily ? t("game.endBodyDaily") : t("game.endBodyClassic")}</p>
      <div class="ef-actions">
        <Button variant="secondary" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t("game.endYes")}
        </Button>
      </div>
    </Modal>
  );
}

export interface MenuSheetProps {
  readonly open: boolean;
  readonly canEnd: boolean;
  readonly onClose: () => void;
  readonly onHowTo: () => void;
  readonly onSettings: () => void;
  readonly onEnd: () => void;
  readonly onHome: () => void;
}

export function MenuSheet({
  open,
  canEnd,
  onClose,
  onHowTo,
  onSettings,
  onEnd,
  onHome,
}: MenuSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title={t("game.menuTitle")}>
      <div class="ef-menu">
        <Button fullWidth onClick={onClose}>
          {t("game.resume")}
        </Button>
        <Button fullWidth variant="secondary" onClick={onHowTo}>
          {t("home.howto")}
        </Button>
        <Button fullWidth variant="secondary" onClick={onSettings}>
          {t("home.settings")}
        </Button>
        {canEnd ? (
          <Button fullWidth variant="danger" onClick={onEnd}>
            {t("game.endGame")}
          </Button>
        ) : null}
        <Button fullWidth variant="secondary" onClick={onHome}>
          {t("common.home")}
        </Button>
      </div>
    </Modal>
  );
}
