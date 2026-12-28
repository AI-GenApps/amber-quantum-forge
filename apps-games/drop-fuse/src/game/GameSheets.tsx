import { Button, Sheet } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { useApp } from "../app/env";
import { Ember } from "../art/Ember";
import { tierName, WIN_TIER } from "../board/tiers";
import { GAME_TITLE } from "../brand";
import { DailySubmitNote } from "../online/DailySubmitNote";
import { t } from "../strings";
import type { Mode } from "./run";
import { shareText } from "./share";
import type { GameResult, Sheet as SheetName } from "./useGame";

export interface SheetsProps {
  readonly mode: Mode;
  readonly sheet: SheetName;
  readonly result: GameResult | null;
  readonly onClose: () => void;
  readonly onAgain: () => void;
  readonly onHome: () => void;
  readonly onGiveUp: () => void;
  readonly onOpen: (sheet: SheetName) => void;
  readonly onHowTo: () => void;
  readonly onSettings: () => void;
}

const Stat = ({ label, value }: { label: string; value: ComponentChildren }) => (
  <div class="df-stat">
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

function ResultBody({ result, mode }: { readonly result: GameResult; readonly mode: Mode }) {
  const { summary } = result;
  return (
    <>
      {result.newBest && mode === "classic" ? <p class="df-badge">{t("result.newBest")}</p> : null}
      <dl class="df-stats">
        <Stat label={t("result.score")} value={summary.score} />
        <Stat label={t("result.bestTier")} value={tierName(summary.highest)} />
        <Stat
          label={t("result.chain")}
          value={
            <span class="df-result-chain">
              {summary.bestChain >= 2 ? <Ember medal={result.chainRecord} /> : null}
              {summary.bestChain}
            </span>
          }
        />
        <Stat label={t("result.moves")} value={summary.moves.length} />
      </dl>
    </>
  );
}

export function GameSheets(props: SheetsProps) {
  const { share, feedback, playables } = useApp();
  const [note, setNote] = useState("");
  const { sheet, result, mode } = props;
  const press = (action: () => void) => () => {
    feedback.emit("button");
    action();
  };

  const doShare = async (): Promise<void> => {
    if (!result || playables) return;
    const outcome = await share({ title: GAME_TITLE, text: shareText(result.summary) });
    if (outcome.cancelled) return;
    if (!outcome.ok) setNote(t("result.shareFailed"));
    else setNote(outcome.path === "clipboard" ? t("result.copied") : t("result.shared"));
  };

  return (
    <>
      <Sheet open={sheet === "menu"} onClose={props.onClose} title={t("menu.title")}>
        <div class="df-stack">
          <Button variant="primary" fullWidth onClick={press(props.onClose)}>
            {t("menu.resume")}
          </Button>
          <Button variant="secondary" fullWidth onClick={press(props.onHowTo)}>
            {t("menu.howTo")}
          </Button>
          <Button variant="secondary" fullWidth onClick={press(props.onSettings)}>
            {t("menu.settings")}
          </Button>
          {mode === "classic" ? (
            <Button
              variant="secondary"
              fullWidth
              onClick={press(() => props.onOpen("confirm-new"))}
            >
              {t("menu.newGame")}
            </Button>
          ) : (
            <Button variant="danger" fullWidth onClick={press(() => props.onOpen("confirm-end"))}>
              {t("menu.endRun")}
            </Button>
          )}
          <Button variant="ghost" fullWidth onClick={press(props.onHome)}>
            {t("menu.home")}
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={sheet === "confirm-new" || sheet === "confirm-end"}
        onClose={props.onClose}
        title={sheet === "confirm-end" ? t("menu.endRun") : t("menu.newGame")}
        variant="modal"
      >
        <p class="df-body">
          {sheet === "confirm-end" ? t("menu.confirmEnd") : t("menu.confirmNew")}
        </p>
        <div class="df-actions">
          <Button variant="secondary" onClick={press(props.onClose)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={press(sheet === "confirm-new" ? props.onAgain : props.onGiveUp)}
          >
            {t("common.yes")}
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={sheet === "win"}
        onClose={props.onClose}
        title={t("result.title.win", { name: tierName(WIN_TIER) })}
        variant="modal"
      >
        <p class="df-body">{t("result.winBody", { tier: WIN_TIER })}</p>
        <div class="df-actions">
          <Button variant="secondary" onClick={press(props.onGiveUp)}>
            {t("result.finish")}
          </Button>
          <Button variant="primary" onClick={press(props.onClose)}>
            {t("result.keep")}
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={sheet === "result" && result !== null}
        onClose={props.onHome}
        dismissOnBackdrop={false}
        title={mode === "daily" ? t("result.title.daily") : t("result.title.over")}
      >
        {result ? <ResultBody result={result} mode={mode} /> : null}
        {mode === "daily" ? <p class="df-body">{t("result.dailyDone")}</p> : null}
        {mode === "daily" ? <DailySubmitNote date={result?.summary.date ?? null} /> : null}
        <p class="df-note" role="status">
          {note}
        </p>
        <div class="df-stack">
          {mode === "classic" ? (
            <Button variant="primary" fullWidth onClick={press(props.onAgain)}>
              {t("result.again")}
            </Button>
          ) : null}
          {playables ? null : (
            <Button variant="secondary" fullWidth onClick={() => void doShare()}>
              {t("result.share")}
            </Button>
          )}
          <Button
            variant={mode === "daily" ? "primary" : "ghost"}
            fullWidth
            onClick={press(props.onHome)}
          >
            {t("result.home")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
