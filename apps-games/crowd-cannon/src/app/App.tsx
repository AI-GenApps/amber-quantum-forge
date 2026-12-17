import { useCurrentScreen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { GameScreen } from "../game/GameScreen";
import { BaseScreen } from "../screens/Base";
import { BootScreen } from "../screens/Boot";
import { ChampionsScreen } from "../screens/Champions";
import { CreditsScreen } from "../screens/Credits";
import { DailyScreen } from "../screens/Daily";
import { HomeScreen } from "../screens/Home";
import { HowToScreen } from "../screens/HowTo";
import { LoadoutScreen } from "../screens/Loadout";
import { MapScreen } from "../screens/Map";
import { OnboardingScreen } from "../screens/Onboarding";
import { SettingsScreen } from "../screens/Settings";
import { ShopScreen } from "../screens/Shop";
import { StatsScreen } from "../screens/Stats";
import { applyAppearance } from "../theme/appearance";
import { AppContext, type AppEnv } from "./AppContext";
import { useProfile, useReducedMotion, useSettings } from "./hooks";
import type { BattleRequest } from "./routes";

function Shell({ env }: { env: AppEnv }) {
  const screen = useCurrentScreen(env.router);
  const settings = useSettings();
  const reduced = useReducedMotion();
  const onboarded = useProfile().prefs.onboarded;

  // Progress restored from the cloud while the first-run intro is open: go straight home.
  useEffect(() => {
    if (onboarded && screen.name === "onboarding") env.router.reset("home");
  }, [env, onboarded, screen.name]);

  useEffect(() => {
    applyAppearance({
      highContrast: settings.highContrast,
      reducedMotion: reduced,
      leftHanded: settings.leftHanded,
    });
  }, [settings.highContrast, settings.leftHanded, reduced]);

  useEffect(() => {
    env.audio.syncSettings({ sound: settings.sound, music: settings.music });
    env.haptics.syncSettings({ haptics: settings.haptics });
  }, [env, settings.sound, settings.music, settings.haptics]);

  // The music plays on menus and in battle alike, only when the player wants it.
  useEffect(() => {
    env.feedback.music(settings.music);
  }, [env, settings.music]);

  useEffect(() => {
    if (env.hook) env.hook.screen = screen.name;
  }, [env, screen.name]);

  useEffect(() => {
    const stopUnlock = env.audio.installUnlock(document);
    const stopBack = env.lifecycle.onBack(() => env.router.handleBack());
    const stopResume = env.lifecycle.onResume(() => {
      void env.audio.resume();
      void env.online.resume().catch(() => undefined);
    });
    const stopPause = env.lifecycle.onPause(() => {
      void env.audio.suspend();
      void env.services.flush();
    });
    return () => {
      stopUnlock();
      stopBack();
      stopResume();
      stopPause();
    };
  }, [env]);

  switch (screen.name) {
    case "onboarding":
      return <OnboardingScreen />;
    case "home":
      return <HomeScreen />;
    case "map":
      return <MapScreen />;
    case "loadout":
      return <LoadoutScreen level={(screen.params as { level: number }).level} />;
    case "battle":
      return (
        <GameScreen key={JSON.stringify(screen.params)} request={screen.params as BattleRequest} />
      );
    case "shop":
      return <ShopScreen />;
    case "champions":
      return <ChampionsScreen />;
    case "base":
      return <BaseScreen />;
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

export interface AppProps {
  readonly env: AppEnv;
  /** The screen to open once the save is loaded (dev and tests: `?stress=1`). */
  readonly entry?: BattleRequest;
}

/** The app: loads the save, then shows the screen the router points at. */
export function App({ env, entry }: AppProps) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      env.portal?.loading();
      if (env.portal) await env.portal.init();
      await env.services.start();
      await env.feedback.preload();
      if (!live) return;
      env.router.reset(env.services.profile.get().prefs.onboarded ? "home" : "onboarding");
      if (entry) env.router.push("battle", entry);
      setReady(true);
      // After the first screen: sync and the daily queue never delay or block play.
      void env.online.start().catch(() => undefined);
    })();
    return () => {
      live = false;
    };
  }, [env, entry]);
  // The first screen is up and takes input: tell the portal the game is ready.
  useEffect(() => {
    if (ready) env.portal?.ready();
  }, [env, ready]);
  return (
    <AppContext.Provider value={env}>
      {ready ? <Shell env={env} /> : <BootScreen />}
      <LiveRegion announcer={env.announcer} />
    </AppContext.Provider>
  );
}
