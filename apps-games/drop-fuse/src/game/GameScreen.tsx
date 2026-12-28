import { COLS } from "@web-games/drop-fuse-core";
import { IconButton, recordGameEvent, Screen, useBackInterceptor } from "@web-games/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { useApp, usePlayablesPaused } from "../app/env";
import { useSignalValue } from "../app/hooks";
import { Board, type ColumnInfo } from "../board/Board";
import { type KeyAction, stepColumn } from "../board/input";
import { tierName } from "../board/tiers";
import { Icon } from "../components/icons";
import { t } from "../strings";
import { ChainBadge } from "./ChainBadge";
import { chainBucket } from "./chain";
import { GameSheets } from "./GameSheets";
import { inDanger, previewDrop, previewHint } from "./preview";
import { QueuePreview } from "./QueuePreview";
import { canUndo, type Mode } from "./run";
import { useGame } from "./useGame";
import { useShortcuts } from "./useShortcuts";

export function GameScreen({ mode }: { readonly mode: Mode }) {
  const env = useApp();
  const playablesPaused = usePlayablesPaused();
  const { router, announcer, feedback } = env;
  const game = useGame(env, mode);
  const { run, player, sheet, setSheet } = game;
  const view = useSignalValue(player.view);
  const [preview, setPreview] = useState<number | null>(null);
  const [hostPaused, setHostPaused] = useState(() => env.playgama?.lifecycle.paused ?? false);
  const leavingResult = useRef(false);

  useEffect(() => {
    const playgama = env.playgama;
    if (!playgama) return undefined;
    setHostPaused(playgama.lifecycle.paused);
    return playgama.lifecycle.onPauseStateChange(setHostPaused);
  }, [env.playgama]);

  const showKeyboardHints = !env.playgama || env.playgama.isDesktop;

  const afterResult = useCallback(
    (action: () => void): void => {
      const playgama = env.playgama;
      if (!playgama || sheet !== "result") {
        action();
        return;
      }
      if (leavingResult.current) return;
      leavingResult.current = true;
      void playgama.showInterstitial("run_complete").finally(() => {
        leavingResult.current = false;
        action();
      });
    },
    [env.playgama, sheet],
  );

  // A daily that was played already has nothing to show: go back. Otherwise announce the board.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once when the screen opens
  useEffect(() => {
    if (run === null) router.pop();
    else game.announceStart();
  }, []);

  const previews = useMemo(
    () =>
      run && !run.state.over
        ? Array.from({ length: COLS }, (_, column) => previewDrop(run.state, column))
        : [],
    [run],
  );

  const closeSheet = useCallback(() => setSheet(null), [setSheet]);
  const interceptBack = useCallback((): boolean => {
    if (sheet === "result") return false;
    setSheet(sheet === null ? "menu" : null);
    return true;
  }, [sheet, setSheet]);
  useBackInterceptor(router, true, interceptBack);

  const onKey = useCallback(
    (action: KeyAction): void => {
      if (action.kind === "drop") game.drop(action.column);
      else if (action.kind === "undo") game.undo();
      else if (action.kind === "menu") setSheet(sheet === null ? "menu" : null);
      else setPreview((current) => stepColumn(current, action.delta));
    },
    [game, sheet, setSheet],
  );
  useShortcuts(!playablesPaused && !hostPaused, onKey);

  if (run === null) return <Screen name="game" class="df-screen" />;

  const { state } = run;
  const columns: ColumnInfo[] = state.cols.map((column, index) => {
    const info = previews[index];
    return {
      filled: column.length,
      overflows: info?.overflows === true,
      hint: info ? previewHint(info) : null,
    };
  });
  const active = preview !== null ? previews[preview] : undefined;
  const undoLabel =
    run.session.undosLeft > 0
      ? t("game.undoLeft", { n: run.session.undosLeft })
      : t("game.undoNone");

  return (
    <Screen name="game" class="df-screen df-game">
      <header class="df-header">
        <IconButton label={t("nav.back")} onClick={() => router.pop()}>
          <Icon name="back" />
        </IconButton>
        <h1 class="df-title">
          {mode === "daily" ? t("game.title.daily") : t("game.title.classic")}
        </h1>
        <div class="df-header-right">
          <IconButton
            label={t("game.menu")}
            onClick={() => {
              feedback.emit("button");
              setSheet("menu");
            }}
          >
            <Icon name="menu" />
          </IconButton>
        </div>
      </header>

      <dl class="df-hud">
        <div class="df-hud-cell">
          <dt>{t("game.score")}</dt>
          <dd data-testid="score">{state.score}</dd>
        </div>
        <div class="df-hud-cell" data-highlight={view.fx.some(({ fx }) => fx.kind === "milestone")}>
          <dt>{t("game.bestTier")}</dt>
          <dd data-testid="best-tier">{state.highest > 0 ? tierName(state.highest) : "-"}</dd>
        </div>
        <div class="df-hud-cell">
          <dt>{t("game.moves")}</dt>
          <dd data-testid="moves">{state.moves}</dd>
        </div>
      </dl>

      <div class="df-stage">
        <Board
          view={view}
          nextTier={state.queue[0] as number}
          columns={columns}
          preview={preview}
          previewTier={state.queue[0] ?? null}
          previewRow={active?.row ?? 0}
          disabled={playablesPaused || hostPaused || state.over || sheet === "result"}
          danger={inDanger(state)}
          onPreview={setPreview}
          onDrop={game.drop}
        />
        <aside class="df-side">
          <QueuePreview queue={state.queue} />
          <ChainBadge
            active={
              sheet === null && view.fx.some(({ fx }) => fx.kind === "chain") ? game.chain : null
            }
            mode={mode}
            best={state.bestChain}
          />
          <p class="df-hint" data-testid="preview-hint" aria-hidden="true">
            {active
              ? previewHint(active)
              : inDanger(state)
                ? t("game.dangerNote")
                : showKeyboardHints
                  ? t("game.keys")
                  : ""}
          </p>
          <button
            type="button"
            class="wg-btn wg-btn--secondary wg-btn--full df-undo"
            disabled={playablesPaused || !canUndo(run)}
            aria-label={undoLabel}
            onClick={game.undo}
          >
            <Icon name="undo" />
            <span aria-hidden="true">
              <span class="df-undo-text">{t("game.undo")} </span>
              <span class="df-undo-count">{run.session.undosLeft}</span>
            </span>
          </button>
        </aside>
      </div>

      <LiveRegion announcer={announcer} />
      <GameSheets
        mode={mode}
        sheet={sheet}
        result={game.result}
        onClose={closeSheet}
        onOpen={setSheet}
        onAgain={() =>
          afterResult(() => {
            env.services.runs.startClassic();
            if (sheet === "result" && game.result) {
              recordGameEvent("fuse_replay_started", {
                mode,
                best_chain: chainBucket(game.result.summary.bestChain),
              });
            }
            router.replace("game", { mode: "classic" });
          })
        }
        onHome={() => afterResult(() => router.reset("home"))}
        onGiveUp={game.giveUp}
        onHowTo={() => {
          setSheet(null);
          router.push("howto");
        }}
        onSettings={() => {
          setSheet(null);
          router.push("settings");
        }}
      />
    </Screen>
  );
}
