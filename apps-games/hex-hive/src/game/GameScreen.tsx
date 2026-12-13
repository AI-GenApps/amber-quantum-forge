import { tierName } from "@web-games/hex-hive-core";
import { Button, IconButton, Modal, Screen, useBackInterceptor } from "@web-games/kit";
import { useCallback, useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { Board } from "../board/Board";
import { MenuIcon, UndoIcon } from "../components/icons";
import { useSignal } from "../state/signal";
import { t } from "../strings";
import { paletteFor } from "../theme/tokens";
import { DirectionPad } from "./DirectionPad";
import { GameMenu } from "./GameMenu";
import { ResultSheet, WinSheet } from "./ResultSheet";
import { useGameKeys } from "./useGameKeys";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div class="hh-stat">
      <span class="hh-stat-label">{label}</span>
      <span class="hh-stat-value">{value}</span>
    </div>
  );
}

export function GameScreen() {
  const env = useApp();
  const { session, router, settings: settingsStore, profile, motion, files } = env;
  const state = useSignal(session.state);
  const settings = useSignal(settingsStore.signal);
  const data = useSignal(profile.signal);
  const [menu, setMenu] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);

  useEffect(() => {
    if (state === null) router.reset("home");
  }, [state, router]);

  const closeMenu = useCallback(() => {
    setMenu(false);
    return true;
  }, []);
  useBackInterceptor(router, menu, closeMenu);

  const sheetOpen = menu || confirmNew || state?.over === true || state?.winPending === true;
  useGameKeys(
    { onMove: (direction) => void session.swipe(direction), onUndo: () => void session.undo() },
    state !== null && !sheetOpen,
  );

  if (state === null) return null;
  const { present, undosLeft } = state.history;
  const bestScore = Math.max(data.save.bestScore, present.score);
  const undoable = state.history.past.length > 0 && undosLeft > 0 && !state.over;
  const mode =
    state.mode === "daily"
      ? t("game.mode.daily", { date: state.date ?? "" })
      : t("game.mode.classic");
  const startNew = (): void => {
    setConfirmNew(false);
    setMenu(false);
    session.startClassic();
  };

  return (
    <Screen name="game" class={`hh-screen hh-game${settings.directionPad ? " hh-game--pad" : ""}`}>
      <ArtImage slot="board-backdrop" class="hh-backdrop" files={files} />
      <header class="hh-gamebar">
        <IconButton label={t("game.menu")} onClick={() => setMenu(true)}>
          <MenuIcon />
        </IconButton>
        <h1 class="hh-mode">{mode}</h1>
        <button
          type="button"
          class="wg-btn wg-btn--secondary hh-undo"
          aria-label={t("game.undoLabel", { left: undosLeft })}
          disabled={!undoable}
          onClick={() => void session.undo()}
        >
          <UndoIcon />
          <span>{t("game.undo", { left: undosLeft })}</span>
        </button>
      </header>
      <section class="hh-hud" aria-label="Game status">
        <Stat label={t("game.score")} value={present.score.toLocaleString("en-US")} />
        <Stat label={t("game.best")} value={bestScore.toLocaleString("en-US")} />
        <Stat label={t("game.moves")} value={String(present.moves)} />
        <Stat
          label={t("game.top")}
          value={present.best > 0 ? `${tierName(present.best)} ${present.best}` : "-"}
        />
      </section>
      <div class="hh-stage">
        <Board
          tiles={state.tiles}
          ghosts={state.ghosts}
          bursts={state.bursts}
          seq={state.seq}
          palette={paletteFor(settings)}
          motion={motion}
          files={files}
          onSwipe={(direction) => void session.swipe(direction)}
        />
      </div>
      {settings.directionPad ? (
        <DirectionPad onMove={(direction) => void session.swipe(direction)} />
      ) : null}
      <GameMenu
        open={menu}
        onClose={() => setMenu(false)}
        onNewGame={() => {
          setMenu(false);
          setConfirmNew(true);
        }}
        onHome={() => router.reset("home")}
        onHowTo={() => {
          setMenu(false);
          router.push("howto");
        }}
        onSettings={() => {
          setMenu(false);
          router.push("settings");
        }}
      />
      <Modal open={confirmNew} onClose={() => setConfirmNew(false)} title={t("home.replaceTitle")}>
        <p class="hh-body">
          {state.mode === "daily" ? t("home.replaceDaily") : t("home.replaceBody")}
        </p>
        <div class="hh-actions">
          <Button variant="secondary" onClick={() => setConfirmNew(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={startNew}>
            {t("home.replaceConfirm")}
          </Button>
        </div>
      </Modal>
      {state.winPending && !state.over ? (
        <WinSheet
          outcome={{
            mode: state.mode,
            date: state.date,
            score: present.score,
            bestTier: present.best,
            moves: present.moves,
            won: true,
          }}
          onKeepPlaying={() => session.dismissWin()}
        />
      ) : null}
      {state.over && state.outcome ? (
        <ResultSheet
          outcome={state.outcome}
          onAgain={() => session.startClassic()}
          onHome={() => router.reset("home")}
        />
      ) : null}
    </Screen>
  );
}
