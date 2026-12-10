import {
  BLACK,
  type Color,
  getPersona,
  type Move,
  opposite,
  pgnShareText,
  WHITE,
} from "@web-games/chess-core";
import { Button, IconButton, Screen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { colorNoun } from "../a11y/labels";
import { useApp } from "../app/AppContext";
import { useSave, useSettingsView } from "../app/hooks";
import type { GameRoute } from "../app/routes";
import { ArtImage } from "../art/ArtImage";
import { PORTRAIT_SLOTS } from "../art/slots";
import { PlayBoard } from "../board/PlayBoard";
import { resolveBoardStyle } from "../board/themes";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { CapturedTray } from "./CapturedTray";
import { ConfirmSheet, PauseSheet } from "./GameSheets";
import { MoveList } from "./MoveList";
import { ResultSheet, resultTitle } from "./ResultSheet";
import { useGameController } from "./useGameController";
import { useShortcuts } from "./useShortcuts";
import type { GameView } from "./view-types";

type Pending = "pause" | "resign" | "restart" | "draw" | null;

const bannerText = (view: GameView, vsAi: boolean, name: string, humanWhite: boolean): string => {
  if (view.finished !== null) return resultTitle(view.finished, vsAi, humanWhite);
  if (view.thinking) return t("game.thinking", { name });
  if (view.status.kind === "check") return t("game.check", { side: colorNoun(view.turn) });
  if (!vsAi) return t("game.turn", { side: colorNoun(view.turn) });
  return view.interactive ? t("game.yourMove") : t("game.waiting", { name });
};

export function GameScreen({ route }: { readonly route: GameRoute }) {
  const env = useApp();
  const { router } = env;
  const { controller, view } = useGameController(route);
  const settings = useSettingsView();
  const save = useSave();
  const [pending, setPending] = useState<Pending>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [manualFlip, setManualFlip] = useState(false);
  const [confirm, setConfirm] = useState<Move | null>(null);
  const { setup } = controller;
  const vsAi = setup.mode === "ai" && setup.opponent !== null;
  const persona = setup.opponent === null ? null : getPersona(setup.opponent);
  const name = persona?.name ?? t("game.passTitle");
  const humanWhite = setup.playerColor === WHITE;
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  const base: Color =
    setup.mode === "pass" && settings.flipBoard ? view.turn : vsAi ? setup.playerColor : WHITE;
  const bottom: Color = (base === BLACK) !== manualFlip ? BLACK : WHITE;
  const flipped = bottom === BLACK;
  const finishedNow = view.finished !== null;

  useEffect(() => {
    if (finishedNow) setResultOpen(true);
  }, [finishedNow]);

  const onMove = (move: Move): void => {
    if (settings.confirmMoves) setConfirm(move);
    else controller.play(move);
  };

  const hint = (): void => {
    controller.requestHint();
  };
  const flip = (): void => setManualFlip((value) => !value);
  const undo = (): void => {
    controller.undo();
  };
  useShortcuts({ u: undo, h: hint, f: flip, escape: () => setPending("pause") });

  const rematch = (): void => router.replace("game", { ...route, resume: false });
  const newGame = (): void =>
    setup.mode === "ai" ? router.replace("setup", { mode: "ai" }) : rematch();
  const share = (): void => {
    const record = save.history[0];
    if (record === undefined) return;
    void env.share({ title: t("share.pgnTitle"), text: pgnShareText(record.pgn) });
  };
  const close = (): void => setPending(null);
  const arrow = confirm ? { from: confirm.from, to: confirm.to } : view.hint;

  return (
    <Screen name="game" class="ch-screen ch-game">
      <Backdrop slot="backdrop-parlor" />
      <ScreenHeader
        title={name}
        right={
          <IconButton label={t("game.menu")} onClick={() => setPending("pause")}>
            <Icon name="menu" />
          </IconButton>
        }
      />
      <div class="ch-banner" data-banner={view.status.kind}>
        {vsAi && persona ? (
          <span class="ch-avatar" data-game-portrait={persona.id}>
            <ArtImage slot={PORTRAIT_SLOTS[persona.id]} fill />
          </span>
        ) : null}
        <span class="ch-banner-text">{bannerText(view, vsAi, name, humanWhite)}</span>
        {vsAi ? (
          <span class="ch-chip" data-rated={view.rated ? "true" : "false"}>
            {view.rated ? t("game.rated") : t("game.casual")}
          </span>
        ) : null}
        {finishedNow && !resultOpen ? (
          <Button size="small" variant="secondary" onClick={() => setResultOpen(true)}>
            {t("game.showResult")}
          </Button>
        ) : null}
      </div>
      {view.note !== null ? (
        <p class="ch-note" data-note="true">
          {view.note}
        </p>
      ) : null}
      <CapturedTray position={view.position} by={opposite(bottom)} style={style} />
      <PlayBoard
        position={view.position}
        legal={confirm ? [] : view.legal}
        selectableColor={view.interactive && !confirm ? view.turn : null}
        flipped={flipped}
        lastMove={view.lastMove}
        checkSquare={view.checkSquare}
        hintFrom={arrow ? arrow.from : null}
        hintArrow={arrow}
        slide={view.slide}
        resetKey={`${view.sans.length}:${view.resetKey}`}
        onMove={onMove}
      />
      <CapturedTray position={view.position} by={bottom} style={style} />
      {confirm ? (
        <div class="ch-confirm-bar" data-confirm-bar="true">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              controller.play(confirm);
              setConfirm(null);
            }}
          >
            {t("game.confirmMove")}
          </Button>
        </div>
      ) : null}
      <MoveList sans={view.sans} />
      <div class="ch-tools" role="toolbar" aria-label={t("game.tools")}>
        <button
          type="button"
          class="ch-tool"
          disabled={!view.canUndo}
          onClick={undo}
          data-tool="undo"
        >
          <Icon name="undo" />
          <span>{t("game.undo")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          disabled={view.hintsLeft <= 0 || !view.interactive}
          onClick={hint}
          data-tool="hint"
        >
          <Icon name="hint" />
          <span>{t("game.hint", { count: view.hintsLeft })}</span>
        </button>
        <button type="button" class="ch-tool" onClick={flip} data-tool="flip">
          <Icon name="flip" />
          <span>{t("game.flip")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          disabled={finishedNow || view.thinking}
          onClick={() => (setup.mode === "pass" ? setPending("draw") : controller.offerDraw())}
          data-tool="draw"
        >
          <Icon name="draw" />
          <span>{t("game.draw")}</span>
        </button>
        <button
          type="button"
          class="ch-tool"
          disabled={finishedNow}
          onClick={() => setPending("resign")}
          data-tool="resign"
        >
          <Icon name="flag" />
          <span>{t("game.resign")}</span>
        </button>
      </div>
      <PauseSheet
        open={pending === "pause"}
        onResume={close}
        onRestart={() => setPending("restart")}
        onHowTo={() => {
          close();
          router.push("howto", { page: "board" });
        }}
        onSettings={() => {
          close();
          router.push("settings");
        }}
        onQuit={() => router.reset("home")}
      />
      <ConfirmSheet
        open={pending === "resign"}
        title={t("resign.title")}
        body={t("resign.body")}
        confirmLabel={t("game.resign")}
        danger
        onConfirm={() => {
          close();
          controller.resign();
        }}
        onCancel={close}
      />
      <ConfirmSheet
        open={pending === "restart"}
        title={t("restart.title")}
        body={t("restart.body")}
        confirmLabel={t("pause.restart")}
        danger
        onConfirm={rematch}
        onCancel={close}
      />
      <ConfirmSheet
        open={pending === "draw"}
        title={t("draw.title")}
        body={t("draw.body")}
        confirmLabel={t("draw.agree")}
        onConfirm={() => {
          close();
          controller.offerDraw();
        }}
        onCancel={close}
      />
      <ResultSheet
        open={resultOpen && finishedNow}
        finished={view.finished}
        vsAi={vsAi}
        humanWhite={humanWhite}
        opponent={persona?.id ?? null}
        onRematch={rematch}
        onNew={newGame}
        onShare={share}
        onHome={() => router.reset("home")}
        onClose={() => setResultOpen(false)}
      />
    </Screen>
  );
}
