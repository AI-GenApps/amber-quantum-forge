import {
  BLACK,
  type Color,
  getPersona,
  isSplitControl,
  type Move,
  opposite,
  pgnShareText,
  WHITE,
} from "@web-games/chess-core";
import { Button, IconButton, Screen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave, useSettingsView } from "../app/hooks";
import type { GameRoute } from "../app/routes";
import { EvalBar } from "../board/EvalBar";
import { PlayBoard } from "../board/PlayBoard";
import { resolveBoardStyle } from "../board/themes";
import { useEvaluation } from "../board/useEvaluation";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { DEFAULT_NAMES } from "../save/types";
import { t } from "../strings";
import { bannerText } from "./banner";
import { GameDialogs, type Pending } from "./GameDialogs";
import { GamePanel } from "./GamePanel";
import { GameTools } from "./GameTools";
import { MoveList } from "./MoveList";
import { customNames } from "./names";
import { PausedBoard } from "./PausedBoard";
import { passOptionsOf } from "./pass-options";
import { ResultSheet } from "./ResultSheet";
import { useFaceBars } from "./useFaceBars";
import { useGameController } from "./useGameController";
import { useNow } from "./useNow";
import { useShortcuts } from "./useShortcuts";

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
  // Face to face: who tapped Resign: the confirm dialog turns to them.
  const [actor, setActor] = useState<Color>(WHITE);
  const { setup } = controller;
  const ticking = view.clock !== null && view.clock.since !== null && view.finished === null;
  const now = useNow(ticking);
  const vsAi = setup.mode === "ai" && setup.opponent !== null;
  const persona = setup.opponent === null ? null : getPersona(setup.opponent);
  const name = persona?.name ?? t("game.passTitle");
  const humanWhite = setup.playerColor === WHITE;
  const style = resolveBoardStyle(settings.boardTheme, settings.pieceSet, settings.highContrast);
  // Pass and Play seating comes from the game, never from a global setting: side by side turns the
  // board to the side to move, face to face keeps White at the bottom and gives each player a bar.
  const face = setup.mode === "pass" && setup.faceToFace;
  const turning = setup.mode === "pass" && !setup.faceToFace;
  const base: Color = turning ? view.turn : vsAi ? setup.playerColor : WHITE;
  const bottom: Color = !face && (base === BLACK) !== manualFlip ? BLACK : WHITE;
  const flipped = bottom === BLACK;
  const finishedNow = view.finished !== null;
  const announced = customNames(setup.names);
  const boardHidden = view.paused && pending === null && !finishedNow;
  // Only this offline screen shows the bar: online games render OnlineGameScreen and never get one.
  const evaluation = useEvaluation(view, settings.showEvalBar);

  useEffect(() => {
    if (finishedNow) setResultOpen(true);
  }, [finishedNow]);

  const onMove = (move: Move): void => {
    if (settings.confirmMoves) setConfirm(move);
    else controller.play(move);
  };

  const openMenu = (): void => {
    if (view.clock !== null) controller.pause();
    setPending("pause");
  };
  const hint = (): void => {
    controller.requestHint();
  };
  const flip = (): void => {
    if (!face) setManualFlip((value) => !value);
  };
  const undo = (): void => {
    controller.undo();
  };
  useShortcuts({
    u: undo,
    h: vsAi ? hint : () => undefined,
    f: flip,
    escape: () => openMenu(),
  });

  // Built from the controller setup, not the route: a game opened with Continue
  // carries no time control or face-to-face flag in its route.
  const rematch = (): void =>
    router.replace("game", {
      ...route,
      side: route.resume ? (humanWhite ? "white" : "black") : route.side,
      resume: false,
      time: setup.time !== null && !isSplitControl(setup.time) ? setup.time : null,
      faceToFace: setup.faceToFace,
      ...(setup.mode === "pass" ? { pass: passOptionsOf(setup) } : {}),
    });
  const newGame = (): void =>
    setup.mode === "ai" ? router.replace("setup", { mode: "ai" }) : rematch();
  const share = (): void => {
    const record = save.history[0];
    if (record === undefined) return;
    void env.share({ title: t("share.pgnTitle"), text: pgnShareText(record.pgn) });
  };
  const close = (): void => {
    setPending(null);
    controller.resume();
  };
  const askResign = (color: Color): void => {
    setActor(color);
    setPending("resign");
  };
  const bar = useFaceBars({
    controller,
    view,
    names: setup.names ?? DEFAULT_NAMES,
    onResign: askResign,
  });
  const arrow = confirm ? { from: confirm.from, to: confirm.to } : view.hint;

  const top: Color = opposite(bottom);
  const panel = (position: "top" | "bottom", color: Color) => (
    <GamePanel
      view={view}
      setup={setup}
      persona={persona}
      position={position}
      color={color}
      style={style}
      now={now}
    />
  );

  const board = boardHidden ? (
    <PausedBoard onResume={() => controller.resume()} />
  ) : (
    <PlayBoard
      position={view.position}
      legal={confirm ? [] : view.legal}
      selectableColor={view.interactive && !confirm ? view.turn : null}
      flipped={flipped}
      rotateBlack={face}
      lastMove={view.lastMove}
      checkSquare={view.checkSquare}
      hintFrom={arrow ? arrow.from : null}
      hintArrow={arrow}
      slide={view.slide}
      rookSlide={view.rookSlide ?? null}
      resetKey={`${view.sans.length}:${view.resetKey}`}
      onMove={onMove}
    />
  );

  return (
    <Screen name="game" class="ch-screen ch-game">
      <Backdrop slot="backdrop-parlor" />
      <div class="ch-game-grid" data-seating={face ? "face" : turning ? "side" : "single"}>
        <header class="ch-game-bar">
          <IconButton label={t("common.back")} onClick={() => router.pop()}>
            <Icon name="back" />
          </IconButton>
          <h1 class="ch-game-title">{vsAi ? t("game.titleAi", { name }) : name}</h1>
          <IconButton label={t("game.menu")} onClick={openMenu}>
            <Icon name="menu" />
          </IconButton>
        </header>
        {face ? bar("top", top) : null}
        {panel("top", top)}
        {evaluation === null ? (
          board
        ) : (
          <div class="ch-board-row" data-eval-row="true">
            <EvalBar display={evaluation} flipped={flipped} />
            {board}
          </div>
        )}
        {panel("bottom", bottom)}
        {face ? bar("bottom", bottom) : null}
        <div class="ch-game-status">
          <div class="ch-banner ch-game-banner" data-banner={view.status.kind}>
            <span class="ch-banner-text">
              {bannerText(view, vsAi, name, humanWhite, announced)}
            </span>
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
        </div>
        <MoveList sans={view.sans} variant="offline" />
        {face ? null : (
          <GameTools
            vsAi={vsAi}
            canUndo={view.canUndo}
            hintsLeft={view.hintsLeft}
            canHint={view.interactive}
            finished={finishedNow}
            thinking={view.thinking}
            canPause={setup.mode === "pass"}
            onPause={() => controller.pause()}
            onUndo={undo}
            onHint={hint}
            onFlip={flip}
            onDraw={() => (setup.mode === "pass" ? setPending("draw") : controller.offerDraw())}
            onResign={() => askResign(view.turn)}
          />
        )}
      </div>
      <GameDialogs
        pending={pending}
        controller={controller}
        resigning={face ? actor : null}
        turned={face && actor === BLACK}
        onClose={close}
        onRestartAsk={() => setPending("restart")}
        onRematch={rematch}
      />
      <ResultSheet
        open={resultOpen && finishedNow}
        finished={view.finished}
        vsAi={vsAi}
        humanWhite={humanWhite}
        opponent={persona?.id ?? null}
        best={persona ? (save.crowns[persona.id] ?? null) : null}
        names={announced}
        onRematch={rematch}
        onNew={newGame}
        onShare={share}
        onHome={() => router.reset("home")}
        onClose={() => setResultOpen(false)}
      />
    </Screen>
  );
}
