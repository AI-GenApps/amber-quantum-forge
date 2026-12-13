import { IconButton, Screen } from "@web-games/kit";
import { useCallback, useEffect, useMemo } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { usePalette, useProfile } from "../app/hooks";
import type { GameParams } from "../app/routes";
import { PlayBoard } from "../board/PlayBoard";
import { BackIcon, MenuIcon } from "../components/icons";
import { modeTitle } from "../copy/text";
import { canUndoNow, type Session } from "../model/session";
import { Controls } from "./Controls";
import { levelOf } from "./describe";
import { Hud } from "./Hud";
import { MenuSheet } from "./MenuSheet";
import { openSession } from "./open";
import { ResultSheet } from "./ResultSheet";
import { useGame } from "./useGame";

function GameView({ initial, params }: { initial: Session; params: GameParams }) {
  const env = useApp();
  const { router } = env;
  const profile = useProfile();
  const palette = usePalette();
  const game = useGame(initial, params);
  const { state } = game;
  const title = modeTitle(state, levelOf(state));

  const leave = useCallback(
    (to: "home" | "levels" | "back") => {
      game.leave();
      if (to === "back") router.handleBack();
      else if (!router.popTo(to)) router.reset(to);
    },
    [game, router],
  );

  return (
    <Screen name="game" class="mt-screen mt-game">
      <header class="mt-header">
        <IconButton label="Back" onClick={() => leave("back")}>
          <BackIcon />
        </IconButton>
        <h1 class="mt-header__title">{title}</h1>
        <IconButton label="Menu" onClick={() => game.setSheet("menu")}>
          <MenuIcon />
        </IconButton>
      </header>
      <Hud state={state} profile={profile} />
      <div class="mt-stage">
        <PlayBoard
          size={state.size}
          cells={state.cells}
          tiles={game.anim.tiles}
          effects={game.anim.effects}
          palette={palette}
          label={`${title} board, ${state.size} by ${state.size}`}
          enabled={game.sheet === "none" && !game.finished}
          onMove={game.move}
          onUndo={game.undo}
          onRestart={() => game.setSheet("menu")}
        />
      </div>
      <Controls
        session={game.session}
        canUndo={canUndoNow(game.session)}
        canRestart={state.mode !== "daily"}
        onUndo={game.undo}
        onRestart={game.restart}
        onMenu={() => game.setSheet("menu")}
      />
      {game.finished && game.sheet === "none" ? (
        <button type="button" class="mt-linkbtn" onClick={() => game.setSheet("result")}>
          Show result
        </button>
      ) : null}
      <MenuSheet game={game} onLeave={() => leave("back")} />
      <ResultSheet game={game} onLeave={(to) => leave(to)} />
    </Screen>
  );
}

/** Opens the session the route asks for and shows it; goes back when there is nothing to open. */
export function GameScreen({ params }: { params: GameParams }) {
  const { services, router } = useApp();
  const opened = useMemo(
    () =>
      openSession(params, {
        profile: services.profile.get(),
        today: services.today(),
        newSeed: () => Math.floor(services.clock.random() * 2 ** 32),
      }),
    [params, services],
  );
  useEffect(() => {
    if (!opened) router.handleBack();
  }, [opened, router]);
  if (!opened) return null;
  return <GameView initial={opened.session} params={params} />;
}
