import { injectKitStyles, useCurrentScreen } from "@web-games/kit";
import { useEffect } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { ToastHost } from "../components/toast";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { OnboardingScreen } from "../onboarding/OnboardingScreen";
import { BootScreen } from "../screens/BootScreen";
import { CreditsScreen } from "../screens/CreditsScreen";
import { DailyScreen } from "../screens/DailyScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { useSignal } from "../state/signal";
import { injectGameStyles } from "../theme/styles";
import { applyAppearance } from "../theme/tokens";
import { AppContext, type AppEnv, useApp } from "./AppContext";

function Outlet() {
  const { router } = useApp();
  const screen = useCurrentScreen(router);
  switch (screen.name) {
    case "boot":
      return <BootScreen />;
    case "onboarding":
      return <OnboardingScreen />;
    case "home":
      return <HomeScreen />;
    case "game":
      return <GameScreen />;
    case "daily":
      return <DailyScreen />;
    case "stats":
      return <StatsScreen />;
    case "settings":
      return <SettingsScreen />;
    case "howto":
      return <HowToScreen />;
    case "credits":
      return <CreditsScreen />;
    default:
      return <HomeScreen />;
  }
}

function Shell() {
  const { settings, audio, haptics, router, lifecycle, boot, announcer } = useApp();
  const values = useSignal(settings.signal);

  useEffect(() => {
    injectKitStyles();
    injectGameStyles();
    let live = true;
    void boot().then((next) => {
      if (live) router.reset(next);
    });
    const stopBack = lifecycle.onBack(() => router.handleBack());
    const stopUnlock = audio.installUnlock(document);
    return () => {
      live = false;
      stopBack();
      stopUnlock();
    };
  }, [boot, router, lifecycle, audio]);

  useEffect(() => {
    applyAppearance(values, settings.reducedMotion());
    audio.syncSettings({ sound: values.sound, music: values.music });
    haptics.syncSettings({ haptics: values.haptics });
  }, [values, settings, audio, haptics]);

  return (
    <>
      <Outlet />
      <LiveRegion announcer={announcer} />
      <ToastHost />
    </>
  );
}

export function App({ env }: { readonly env: AppEnv }) {
  return (
    <AppContext.Provider value={env}>
      <Shell />
    </AppContext.Provider>
  );
}
