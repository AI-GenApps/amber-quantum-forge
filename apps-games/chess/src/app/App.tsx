import { Button, systemPrefersReducedMotion, useCurrentScreen } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { ArchiveScreen } from "../daily/ArchiveScreen";
import { DailyPlayScreen } from "../daily/DailyPlayScreen";
import { DailyScreen } from "../daily/DailyScreen";
import { DesignPickerScreen } from "../design/DesignPickerScreen";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { OnboardingScreen } from "../onboarding/OnboardingScreen";
import { LobbyScreen } from "../online/screens/LobbyScreen";
import { OnlineGameScreen } from "../online/screens/OnlineGameScreen";
import { RoomScreen } from "../online/screens/RoomScreen";
import { ChaptersScreen } from "../puzzles/ChaptersScreen";
import { PuzzleListScreen } from "../puzzles/PuzzleListScreen";
import { PuzzleScreen } from "../puzzles/PuzzleScreen";
import { AboutScreen } from "../screens/AboutScreen";
import { BootScreen } from "../screens/BootScreen";
import { HistoryScreen } from "../screens/HistoryScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { PlaySetupScreen } from "../screens/PlaySetupScreen";
import { ReplayScreen } from "../screens/ReplayScreen";
import { StatisticsScreen } from "../screens/StatisticsScreen";
import { SettingsScreen } from "../screens/settings/SettingsScreen";
import { SettingsSectionScreen } from "../screens/settings/SettingsSectionScreen";
import { t } from "../strings";
import { effectiveAppTheme } from "../theme/appThemes";
import { loadFaces } from "../theme/fontLoader";
import { facesFor } from "../theme/fonts";
import { injectGameStyles } from "../theme/styles";
import { injectTrainingStyles } from "../theme/styles-training";
import { applyGameTheme } from "../theme/tokens";
import { TrainingHubScreen } from "../training/TrainingHubScreen";
import { TrainingLeaderboardScreen } from "../training/TrainingLeaderboardScreen";
import { TrainingRunScreen } from "../training/TrainingRunScreen";
import { AppSheet } from "../ui/AppSheet";
import { AppContext, type AppEnv, useApp } from "./AppContext";
import { AppNavigation, appNavigationIsVisible } from "./AppNavigation";
import { useSettingsView } from "./hooks";

function Outlet() {
  const { router } = useApp();
  const screen = useCurrentScreen(router);
  switch (screen.name) {
    case "boot":
      return <BootScreen />;
    case "onboarding":
      return <OnboardingScreen joinCode={screen.params?.joinCode} />;
    case "designPicker":
      return <DesignPickerScreen joinCode={screen.params?.joinCode} />;
    case "home":
      return <HomeScreen />;
    case "setup":
      return <PlaySetupScreen mode={screen.params.mode} prefill={screen.params.prefill} />;
    case "game":
      return <GameScreen route={screen.params} />;
    case "chapters":
      return <ChaptersScreen />;
    case "puzzleList":
      return <PuzzleListScreen chapter={screen.params.chapter} />;
    case "puzzle":
      return <PuzzleScreen id={screen.params.id} />;
    case "training":
      return <TrainingHubScreen />;
    case "trainingRun":
      return <TrainingRunScreen route={screen.params} />;
    case "trainingLeaderboard":
      return <TrainingLeaderboardScreen />;
    case "daily":
      return <DailyScreen />;
    case "dailyPlay":
      return <DailyPlayScreen date={screen.params.date} />;
    case "archive":
      return <ArchiveScreen />;
    case "stats":
      return <StatisticsScreen />;
    case "history":
      return <HistoryScreen />;
    case "replay":
      return <ReplayScreen id={screen.params.id} />;
    case "settings":
      return <SettingsScreen />;
    case "settingsSection":
      return <SettingsSectionScreen section={screen.params.section} />;
    case "howto":
      return <HowToScreen page={screen.params.page} />;
    case "online":
      return <LobbyScreen joinCode={screen.params?.joinCode} />;
    case "onlineRoom":
      return <RoomScreen route={screen.params} />;
    case "onlineGame":
      return <OnlineGameScreen matchId={screen.params.matchId} />;
    default:
      return <AboutScreen />;
  }
}

function ExitSheet({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const { exitApp } = useApp();
  return (
    <AppSheet open={open} onClose={onClose} title={t("home.exitTitle")} variant="modal">
      <p class="ch-body">{t("home.exitBody")}</p>
      <div class="ch-actions">
        <Button variant="secondary" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" onClick={exitApp}>
          {t("home.exitConfirm")}
        </Button>
      </div>
    </AppSheet>
  );
}

function Shell() {
  const env = useApp();
  const { router, lifecycle, motion, services, audio, haptics, feedback, announcer } = env;
  const screen = useCurrentScreen(router);
  const showNavigation = appNavigationIsVisible(screen.name);
  const settings = useSettingsView();
  const [exitOpen, setExitOpen] = useState(false);
  const outlet = useRef<HTMLDivElement>(null);
  const token = useRef({ entry: screen, key: 0 });
  if (token.current.entry !== screen) token.current = { entry: screen, key: token.current.key + 1 };
  const reduced =
    services.settings.effectiveReducedMotion(systemPrefersReducedMotion()) ||
    settings.reducedMotion;

  useEffect(() => {
    injectGameStyles();
    injectTrainingStyles();
  }, []);

  useEffect(
    () => applyGameTheme(settings.appTheme, settings.highContrast, reduced),
    [settings.appTheme, settings.highContrast, reduced],
  );

  // A theme's faces load when it becomes active. The first run is skipped: it still sees the
  // default settings, and boot loads the saved theme's faces once the save is read.
  const fontsSeen = useRef(false);
  useEffect(() => {
    if (!fontsSeen.current) {
      fontsSeen.current = true;
      return;
    }
    void loadFaces(facesFor(effectiveAppTheme(settings.appTheme, settings.highContrast).fonts));
  }, [settings.appTheme, settings.highContrast]);

  // The native status bar and the browser chrome follow the interface theme.
  useEffect(() => {
    const { statusBar } = effectiveAppTheme(settings.appTheme, settings.highContrast);
    void lifecycle.setupDisplay({
      lockPortrait: false,
      statusBarColor: statusBar.color,
      statusBarStyle: statusBar.style,
    });
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", statusBar.color);
  }, [lifecycle, settings.appTheme, settings.highContrast]);

  useEffect(() => {
    audio.syncSettings({ sound: settings.sound, music: settings.music });
    haptics.syncSettings({ haptics: settings.haptics });
  }, [audio, haptics, settings.sound, settings.music, settings.haptics]);

  useEffect(() => audio.installUnlock(), [audio]);

  useEffect(
    () => lifecycle.onBack(() => router.handleBack(), { onExit: () => setExitOpen(true) }),
    [lifecycle, router],
  );

  useEffect(() => {
    const offPause = lifecycle.onPause(() => {
      void services.store.flush();
      void audio.suspend();
    });
    const offResume = lifecycle.onResume(() => void audio.resume());
    return () => {
      offPause();
      offResume();
    };
  }, [lifecycle, services, audio]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every route change replays the transition
  useEffect(() => {
    const element = outlet.current;
    if (element === null) return;
    void motion.tween(
      element,
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0px)" },
      ],
      { duration: 200 },
    );
  }, [screen, motion]);

  const onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("button");
    if (button === null || button.disabled) return;
    feedback.emit("button");
  };

  useEffect(() => () => announcer.clear(), [announcer]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: delegated click sound for real buttons
    // biome-ignore lint/a11y/noStaticElementInteractions: the buttons inside are the interactive elements
    <div
      class="ch-app"
      data-app-design={settings.appDesign ?? "classic"}
      data-nav-visible={showNavigation ? "true" : "false"}
      onClick={onClick}
    >
      <div class="ch-outlet" ref={outlet} data-route={screen.name}>
        <div key={token.current.key} class="ch-route">
          <Outlet />
        </div>
      </div>
      {showNavigation ? (
        <AppNavigation
          screen={screen}
          onNavigate={() => {
            if (outlet.current !== null) outlet.current.scrollTop = 0;
          }}
        />
      ) : null}
      <LiveRegion announcer={announcer} />
      <ExitSheet open={exitOpen} onClose={() => setExitOpen(false)} />
    </div>
  );
}

export function App({ env }: { readonly env: AppEnv }) {
  return (
    <AppContext.Provider value={env}>
      <Shell />
    </AppContext.Provider>
  );
}
