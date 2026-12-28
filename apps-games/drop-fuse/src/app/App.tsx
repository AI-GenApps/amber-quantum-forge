import { useCurrentScreen } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { OnboardingScreen } from "../howto/OnboardingScreen";
import { watchFinishedRuns } from "../online/daily";
import { CreditsScreen } from "../screens/CreditsScreen";
import { DailyScreen } from "../screens/DailyScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { t } from "../strings";
import { applyPalette } from "../theme/apply";
import { paletteFor } from "../theme/palettes";
import { AppContext, type AppEnv, PlayablesPauseContext } from "./env";
import { useSignalValue } from "./hooks";

function BootScreen({ saveError }: { readonly saveError: boolean }) {
  return (
    <div class="df-boot" role="status" data-screen="boot">
      <div class="df-spinner" aria-hidden="true" />
      <p role={saveError ? "alert" : undefined}>
        {saveError ? t("app.saveLoadFailed") : t("app.loading")}
      </p>
    </div>
  );
}

function Routes({ env, saveError }: { readonly env: AppEnv; readonly saveError: boolean }) {
  const entry = useCurrentScreen(env.router);
  switch (entry.name) {
    case "boot":
      return <BootScreen saveError={saveError} />;
    case "onboarding":
      return <OnboardingScreen />;
    case "home":
      return <HomeScreen />;
    case "game":
      return <GameScreen mode={entry.params.mode} />;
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
  }
}

/** Applies the player's settings to the theme, sound and haptics whenever they change. */
function useSettingsEffects(env: AppEnv): void {
  const settings = useSignalValue(env.services.settings.signal);
  useEffect(() => {
    applyPalette(paletteFor(settings), env.reducedMotion());
    env.audio.syncSettings({ sound: settings.sound, music: false });
    env.haptics.syncSettings({ haptics: settings.haptics });
  }, [env, settings]);
  useEffect(() => {
    const media = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return undefined;
    const apply = (): void =>
      applyPalette(paletteFor(env.services.settings.get()), env.reducedMotion());
    media.addEventListener?.("change", apply);
    return () => media.removeEventListener?.("change", apply);
  }, [env]);
}

export function App({ env }: { readonly env: AppEnv }) {
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [playablesPaused, setPlayablesPaused] = useState(env.playables?.paused ?? false);
  const [key, setKey] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const entry = useCurrentScreen(env.router);

  useSettingsEffects(env);

  useEffect(
    () =>
      env.playables?.subscribePaused((paused) => {
        setPlayablesPaused(paused);
        if (root.current) root.current.inert = paused;
      }),
    [env.playables],
  );
  useEffect(() => {
    if (root.current) root.current.inert = playablesPaused;
  }, [playablesPaused]);
  useEffect(() => {
    env.playables?.firstFrameReady();
  }, [env.playables]);
  useEffect(() => {
    if (!ready || entry.name === "boot") return;
    env.playables?.gameReady();
  }, [entry.name, env.playables, ready]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (env.playables) await env.playables.adapter.ready();
        await env.playgama?.initialize();
        await env.services.start();
        if (!env.playables && !env.playgama) void env.online.start().catch(() => undefined);
        await env.prepare();
        if (cancelled) return;
        const { onboarded } = env.services.profile.get().app;
        env.router.reset(onboarded ? "home" : "onboarding");
        setReady(true);
        void env.playgama?.markGameReady();
      } catch (error) {
        if (cancelled) return;
        if (!env.playables) throw error;
        setSaveError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [env]);

  useEffect(() => env.router.subscribe(() => setKey((value) => value + 1)), [env]);
  useEffect(() => {
    if (env.playables) return undefined;
    return watchFinishedRuns(env.services.runs, env.online);
  }, [env]);
  useEffect(() => env.lifecycle.onBack(() => env.router.handleBack()), [env]);
  useEffect(() => {
    const offPause = env.lifecycle.onPause(async () => {
      await Promise.all([env.audio.suspend(), env.services.profile.flush()]);
    });
    const offResume = env.lifecycle.onResume(() => {
      void env.audio.resume();
      if (!env.playables && !env.playgama) void env.online.resume().catch(() => undefined);
    });
    const offUnlock = env.audio.installUnlock();
    return () => {
      offPause();
      offResume();
      offUnlock();
    };
  }, [env]);

  return (
    <AppContext.Provider value={env}>
      <PlayablesPauseContext.Provider value={playablesPaused}>
        <div
          class="df-app"
          data-ready={ready}
          data-playables-paused={playablesPaused ? "true" : "false"}
          ref={root}
        >
          <main class="df-outlet" key={key}>
            <Routes env={env} saveError={saveError} />
          </main>
        </div>
      </PlayablesPauseContext.Provider>
    </AppContext.Provider>
  );
}
