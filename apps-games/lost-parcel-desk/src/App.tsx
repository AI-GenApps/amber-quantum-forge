import { useCurrentScreen } from "@web-games/kit";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Backdrop, backdropFor } from "./art/Backdrop";
import { hasArt } from "./art/manifest";
import { useGameFeedback, useUiSounds } from "./feedback/useGameFeedback";
import { TutorialProvider } from "./onboarding/TutorialProvider";
import { Achievements } from "./screens/Achievements";
import { Almanac } from "./screens/Almanac";
import { BoardScreen } from "./screens/Board";
import { Boot } from "./screens/Boot";
import { Credits } from "./screens/Credits";
import { Daily } from "./screens/Daily";
import { Files } from "./screens/Files";
import { Home } from "./screens/Home";
import { HowTo } from "./screens/HowTo";
import { Intro } from "./screens/Intro";
import { Ledger } from "./screens/Ledger";
import { TownMap } from "./screens/Map";
import { Records } from "./screens/Records";
import { Reveal } from "./screens/Reveal";
import { Settings } from "./screens/Settings";
import { Table } from "./screens/Table";
import { Themes } from "./screens/Themes";
import { Viewer } from "./screens/Viewer";
import { Confirm } from "./sheets/Confirm";
import {
  AppContext,
  type AppContextValue,
  PlayablesPauseContext,
  useApp,
  useFeedback,
  usePlayablesPaused,
  useProfile,
  useReducedMotion,
  useSettings,
} from "./state/app";
import { GameContext } from "./state/useGame";
import { t } from "./strings";
import { installTheme } from "./theme/install";

function CurrentScreen() {
  const { router } = useApp();
  const entry = useCurrentScreen(router);
  switch (entry.name) {
    case "boot":
      return <Boot />;
    case "home":
      return <Home />;
    case "files":
      return <Files />;
    case "intro":
      return <Intro target={entry.params} />;
    case "table":
      return <Table target={entry.params} />;
    case "viewer":
      return <Viewer target={entry.params} />;
    case "board":
      return <BoardScreen target={entry.params} />;
    case "reveal":
      return <Reveal target={entry.params} />;
    case "map":
      return <TownMap />;
    case "almanac":
      return <Almanac target={entry.params} />;
    case "ledger":
      return <Ledger />;
    case "daily":
      return <Daily />;
    case "achievements":
      return <Achievements />;
    case "records":
      return <Records />;
    case "themes":
      return <Themes />;
    case "settings":
      return <Settings />;
    case "howto":
      return <HowTo />;
    case "credits":
      return <Credits />;
  }
}

function Shell() {
  const app = useApp();
  const profile = useProfile();
  const settings = useSettings();
  const reducedMotion = useReducedMotion();
  const feedback = useFeedback();
  const playablesPaused = usePlayablesPaused();
  const [quit, setQuit] = useState(false);
  const appRoot = useRef<HTMLDivElement>(null);
  const readySignaled = useRef(false);
  const entry = useCurrentScreen(app.router);
  const key = `${entry.name}:${JSON.stringify(entry.params ?? null)}`;
  const setAppRoot = useCallback(
    (element: HTMLDivElement | null) => {
      appRoot.current = element;
      if (element) element.inert = playablesPaused;
    },
    [playablesPaused],
  );

  useEffect(() => {
    if (entry.name === "boot" || readySignaled.current) return;
    app.playables?.gameReady();
    readySignaled.current = true;
  }, [app.playables, entry.name]);

  useEffect(
    () =>
      app.playables?.subscribePaused((paused) => {
        if (appRoot.current) appRoot.current.inert = paused;
      }),
    [app.playables],
  );

  useEffect(
    () =>
      installTheme({
        themeId: profile.themeSelected,
        highContrast: settings.highContrast,
        reducedMotion,
      }),
    [profile.themeSelected, settings.highContrast, reducedMotion],
  );

  useEffect(() => {
    feedback.setScene(entry.name === "board" ? "case" : "desk");
  }, [feedback, entry.name]);

  useGameFeedback();
  useUiSounds();

  useEffect(
    () =>
      app.lifecycle?.onBack(() => app.router.handleBack(), {
        onExit: () => {
          if (!app.playables) setQuit(true);
        },
      }),
    [app],
  );

  const scene = backdropFor(entry.name);
  const sceneArt = scene !== null && hasArt(scene, app.artManifest);
  return (
    <TutorialProvider>
      {scene !== null ? (
        <Backdrop
          slot={scene}
          plain={settings.highContrast}
          {...(app.artManifest ? { manifest: app.artManifest } : {})}
        />
      ) : null}
      <div
        class="lp-app"
        key={key}
        ref={setAppRoot}
        data-route={entry.name}
        data-backdrop={sceneArt ? "image" : "none"}
        data-playables-paused={playablesPaused ? "true" : "false"}
      >
        <CurrentScreen />
      </div>
      <Confirm
        open={quit && !app.playables}
        title={t("confirmQuitTitle")}
        body={t("confirmQuitBody")}
        confirmLabel={t("confirmQuitYes")}
        cancelLabel={t("cancel")}
        onCancel={() => setQuit(false)}
        onConfirm={() => {
          setQuit(false);
          app.exitApp?.();
        }}
      />
    </TutorialProvider>
  );
}

export function App({ app }: { app: AppContextValue }) {
  const [paused, setPaused] = useState(app.playables?.paused ?? false);
  useEffect(() => app.playables?.subscribePaused(setPaused), [app.playables]);
  return (
    <AppContext.Provider value={app}>
      <PlayablesPauseContext.Provider value={paused}>
        <GameContext.Provider value={app.game}>
          <Shell />
        </GameContext.Provider>
      </PlayablesPauseContext.Provider>
    </AppContext.Provider>
  );
}
