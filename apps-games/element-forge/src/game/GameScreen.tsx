import { CATALYST_EVERY } from "@web-games/element-forge-core";
import { Button, IconButton, ProgressBar, Screen, Toast } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useViewSettings } from "../app/hooks";
import { Board } from "../board/Board";
import { useBoardKeys, useSwipe } from "../board/useBoardInput";
import { MenuIcon, UndoIcon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import type { Mode } from "../state/session";
import { t } from "../strings";
import { EndSheet, MenuSheet, ResultSheet, WinSheet } from "./GameSheets";
import { useGameController } from "./useGameController";

function Stat({
  id,
  label,
  value,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: number;
}) {
  return (
    <div class="ef-stat" data-stat={id}>
      <span class="ef-stat__label">{label}</span>
      <span class="ef-stat__value">{value}</span>
    </div>
  );
}

export function GameScreen({ mode }: { readonly mode: Mode }) {
  const env = useApp();
  const settings = useViewSettings();
  const game = useGameController(mode);
  const swipe = useSwipe(game.move, !game.frozen && game.sheet === "none");
  useBoardKeys(game.move, game.undo, !game.frozen);

  const daily = mode === "daily";
  const state = game.session.run.state;
  const undoLabel = daily
    ? t("game.undoDaily")
    : game.undoLeft > 0
      ? t("game.undo", { left: game.undoLeft })
      : t("game.undoNone");
  const meter = game.catalystOnBoard
    ? t("game.catalystOnBoard")
    : game.movesToCatalyst === 1
      ? t("game.catalystNext")
      : t("game.catalystSoon", { moves: game.movesToCatalyst });

  const leave = (): void => {
    game.closeSheet();
    env.router.reset("home");
  };
  const go = (route: "howto" | "settings"): void => {
    game.closeSheet();
    env.router.push(route);
  };

  return (
    <Screen name="game" class="ef-game">
      <div class="ef-col">
        <ScreenHeader
          title={daily ? t("game.daily") : t("game.classic")}
          end={
            <IconButton label={t("game.menu")} onClick={() => game.openSheet("menu")}>
              <MenuIcon />
            </IconButton>
          }
        />
        <div class="ef-game__body">
          <div class="ef-hud">
            <Stat id="score" label={t("game.score")} value={state.score} />
            <Stat id="best" label={t("game.best")} value={game.best} />
            <Stat id="moves" label={t("game.moves")} value={game.session.run.moves.length} />
          </div>
          <div class="ef-meter" data-live={game.catalystOnBoard ? "true" : "false"}>
            <p>{meter}</p>
            <ProgressBar
              label={t("game.catalystMeter")}
              value={(state.moves % CATALYST_EVERY) / CATALYST_EVERY}
              max={1}
            />
          </div>
          <div class="ef-game__board">
            <Board
              model={game.model}
              bursts={game.bursts}
              showNames={settings.colorBlind}
              handlers={swipe}
            />
          </div>
          <div class="ef-game__tools">
            <Button
              variant="secondary"
              disabled={!game.canUndo}
              onClick={game.undo}
              class="ef-undo"
            >
              <UndoIcon /> {undoLabel}
            </Button>
          </div>
          {game.locked ? (
            <p class="ef-note">{t("daily.final")}</p>
          ) : daily ? (
            <p class="ef-note">{t("daily.noUndo")}</p>
          ) : null}
        </div>
      </div>
      {game.toast ? (
        <Toast message={game.toast} tone="success" onDismiss={game.dismissToast} />
      ) : null}
      <MenuSheet
        open={game.sheet === "menu"}
        canEnd={!game.frozen}
        onClose={game.closeSheet}
        onHowTo={() => go("howto")}
        onSettings={() => go("settings")}
        onEnd={() => game.openSheet("end")}
        onHome={leave}
      />
      <EndSheet
        open={game.sheet === "end"}
        daily={daily}
        onClose={game.closeSheet}
        onConfirm={game.endGame}
      />
      <WinSheet open={game.sheet === "win"} onKeepGoing={game.closeSheet} />
      <ResultSheet
        open={game.sheet === "result"}
        result={game.result}
        daily={daily}
        onClose={game.closeSheet}
        onShare={() => void game.share()}
        onAgain={game.playAgain}
        onHome={leave}
      />
    </Screen>
  );
}
