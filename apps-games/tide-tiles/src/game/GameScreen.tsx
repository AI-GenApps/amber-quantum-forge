import { IconButton } from "@web-games/kit";
import type { Move } from "@web-games/tide-tiles-core";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSettings, useSignalValue } from "../app/hooks";
import type { GameRoute } from "../app/routes";
import { Board } from "../board/Board";
import { MovePad } from "../board/MovePad";
import { useBoardInput } from "../board/useBoardInput";
import { Icon } from "../components/icons";
import { t } from "../strings";
import { MenuSheet, ResultSheet, WinSheet } from "./GameSheets";
import { StatBox, TideMeter } from "./Hud";

export function GameScreen({ route }: { readonly route: GameRoute }) {
  const { session, router } = useApp();
  const settings = useSettings();
  const view = useSignalValue(session.view);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const board = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a run is opened once per visit
  useEffect(() => {
    if (session.open(route.mode, route.resume) === "done") {
      router.replace("daily");
      return;
    }
    // Coming back from settings or the how-to must continue this run, not start another.
    router.replace("game", { mode: route.mode, resume: true });
    setReady(true);
  }, []);

  const sheetOpen = menu || view?.result != null || view?.winPrompt === true;
  const playing = ready && view !== null && !view.over && !sheetOpen;
  useBoardInput(
    board,
    {
      onMove: (move: Move) => void session.swipe(move),
      onUndo: () => void session.undo(),
      onMenu: () => setMenu(true),
    },
    playing,
  );

  if (!ready || view === null) return <main class="tt-screen tt-game" data-screen="game" />;
  const daily = view.mode === "daily";
  const undoLabel = daily
    ? t("game.undoDaily")
    : view.undosLeft > 0
      ? t("game.undoLeft", { left: view.undosLeft })
      : t("game.undoNone");
  return (
    <main class="tt-screen tt-game" data-screen="game" data-mode={view.mode}>
      <header class="tt-game-bar">
        <IconButton label={t("game.menu")} onClick={() => setMenu(true)}>
          <Icon name="menu" />
        </IconButton>
        <h1 class="tt-game-title" tabIndex={-1}>
          {daily ? `${t("game.titleDaily")} ${view.date ?? ""}` : t("game.title")}
        </h1>
        <IconButton label={undoLabel} disabled={!view.canUndo} onClick={() => void session.undo()}>
          <Icon name="undo" />
        </IconButton>
      </header>
      <div class="tt-game-main">
        <section class="tt-game-panel" aria-label={t("game.score")}>
          <div class="tt-stats">
            <StatBox id="score" label={t("game.score")} value={view.state.score} />
            <StatBox id="best" label={t("game.best")} value={view.best} />
            <StatBox id="swipes" label={t("game.swipes")} value={view.state.swipes} />
          </div>
          <TideMeter view={view} />
        </section>
        <div class="tt-game-stage">
          <Board view={view} showNumbers={settings.showNumbers} boardRef={board} />
        </div>
      </div>
      <MovePad onMove={(move) => void session.swipe(move)} disabled={!playing} />
      <MenuSheet open={menu} daily={daily} onClose={() => setMenu(false)} />
      {view.result ? <ResultSheet result={view.result} /> : null}
      {view.winPrompt && !view.result ? <WinSheet onKeep={() => session.dismissWin()} /> : null}
    </main>
  );
}
