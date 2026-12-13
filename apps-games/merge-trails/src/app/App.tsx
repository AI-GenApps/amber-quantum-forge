import { useCurrentScreen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { OnboardingScreen } from "../onboarding/OnboardingScreen";
import { BootScreen } from "../screens/Boot";
import { CreditsScreen } from "../screens/Credits";
import { DailyScreen } from "../screens/Daily";
import { HomeScreen } from "../screens/Home";
import { LevelsScreen } from "../screens/Levels";
import { SettingsScreen } from "../screens/Settings";
import { StatsScreen } from "../screens/Stats";
import { applyAppearance } from "../theme/appearance";
import { AppContext, type AppEnv } from "./AppContext";
import { useProfile, useReducedMotion, useSettings } from "./hooks";
import type { GameParams } from "./routes";

function Shell({ env }: { env: AppEnv }) {
  const screen = useCurrentScreen(env.router);
  const settings = useSettings();
  const profile = useProfile();
  const reduced = useReducedMotion();

  useEffect(() => {
    applyAppearance({
      highContrast: settings.highContrast,
      colourBlind: profile.colourBlind,
      reducedMotion: reduced,
    });
  }, [settings.highContrast, profile.colourBlind, reduced]);

  useEffect(() => {
    // There is no music in this game, so the music switch is always off.
    env.audio.syncSettings({ sound: settings.sound, music: false });
    env.haptics.syncSettings({ haptics: settings.haptics });
  }, [env, settings.sound, settings.haptics]);

  useEffect(() => {
    const stopUnlock = env.audio.installUnlock(document);
    const stopBack = env.lifecycle.onBack(() => env.router.handleBack(), { onExit: env.exitApp });
    const stopPause = env.lifecycle.onPause(() => {
      void env.audio.suspend();
      void env.services.flush();
    });
    const stopResume = env.lifecycle.onResume(() => {
      void env.audio.resume();
      void env.online.resume().catch(() => undefined);
    });
    return () => {
      stopUnlock();
      stopBack();
      stopPause();
      stopResume();
    };
  }, [env]);

  switch (screen.name) {
    case "onboarding":
      return <OnboardingScreen />;
    case "home":
      return <HomeScreen />;
    case "levels":
      return <LevelsScreen />;
    case "game":
      return (
        <GameScreen key={JSON.stringify(screen.params)} params={screen.params as GameParams} />
      );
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
      return <BootScreen />;
  }
}

/** The app: loads the save, then shows the screen the router points at. */
export function App({ env }: { env: AppEnv }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      await env.services.start();
      await env.feedback.preload();
      if (!live) return;
      env.router.reset(env.services.profile.get().onboarded ? "home" : "onboarding");
      setReady(true);
      // After the first screen: sync and the daily queue never delay or block play.
      void env.online.start().catch(() => undefined);
    })();
    return () => {
      live = false;
    };
  }, [env]);
  return (
    <AppContext.Provider value={env}>
      {ready ? <Shell env={env} /> : <BootScreen />}
      <LiveRegion announcer={env.announcer} />
    </AppContext.Provider>
  );
}
