import { Button, useCurrentScreen } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { AppSheet } from "../components/AppSheet";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { OnboardingScreen } from "../onboarding/OnboardingScreen";
import { resumeOnline } from "../online/online";
import { BootScreen } from "../screens/BootScreen";
import { CreditsScreen } from "../screens/CreditsScreen";
import { DailyScreen } from "../screens/DailyScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { t } from "../strings";
import { paletteFor } from "../theme/palettes";
import { injectGameStyles } from "../theme/styles";
import { applyGameTheme } from "../theme/tokens";
import { AppContext, type AppEnv, useApp } from "./AppContext";
import { useSettings } from "./hooks";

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
      return <GameScreen route={screen.params} />;
    case "daily":
      return <DailyScreen />;
    case "stats":
      return <StatsScreen />;
    case "settings":
      return <SettingsScreen />;
    case "howto":
      return <HowToScreen />;
    default:
      return <CreditsScreen />;
  }
}

function ExitSheet({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const { exitApp } = useApp();
  return (
    <AppSheet open={open} onClose={onClose} title={t("app.exitTitle")} variant="modal">
      <p class="tt-body">{t("app.exitBody")}</p>
      <div class="tt-actions">
        <Button variant="secondary" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" onClick={exitApp}>
          {t("app.exitConfirm")}
        </Button>
      </div>
    </AppSheet>
  );
}

function Shell() {
  const env = useApp();
  const { router, lifecycle, motion, services, synth, haptics, feedback, announcer, online } = env;
  const screen = useCurrentScreen(router);
  const settings = useSettings();
  const [exitOpen, setExitOpen] = useState(false);
  const outlet = useRef<HTMLDivElement>(null);
  const reduced = env.reducedMotion();
  const palette = paletteFor(settings);

  useEffect(() => {
    injectGameStyles();
  }, []);

  useEffect(
    () => applyGameTheme({ ...settings, reducedMotion: reduced }, palette),
    [settings, reduced, palette],
  );

  useEffect(() => {
    synth.setEnabled(settings.sound);
    haptics.syncSettings({ haptics: settings.haptics });
  }, [synth, haptics, settings.sound, settings.haptics]);

  useEffect(() => {
    let live = true;
    void env.boot().then(() => {
      if (live) router.reset(services.meta.get().onboarded ? "home" : "onboarding");
    });
    return () => {
      live = false;
    };
  }, [env, router, services]);

  useEffect(
    () => lifecycle.onBack(() => router.handleBack(), { onExit: () => setExitOpen(true) }),
    [lifecycle, router],
  );

  useEffect(() => {
    const offPause = lifecycle.onPause(() => {
      void services.flush();
      synth.suspend();
    });
    const offResume = lifecycle.onResume(() => {
      synth.resume();
      resumeOnline(online);
    });
    return () => {
      offPause();
      offResume();
    };
  }, [lifecycle, services, synth, online]);

  // Each screen eases in, and keyboard and screen-reader users land on its heading.
  useEffect(() => {
    const element = outlet.current;
    if (element === null) return;
    void motion.tween(
      element,
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0px)" },
      ],
      { duration: 180 },
    );
    if (screen.name !== "game")
      element.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, [screen.name, motion]);

  const onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("button");
    if (button === null || button.disabled || button.classList.contains("tt-pad-btn")) return;
    feedback.emit("button");
  };

  useEffect(() => () => announcer.clear(), [announcer]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: delegated click sound for real buttons
    // biome-ignore lint/a11y/noStaticElementInteractions: the buttons inside are the interactive elements
    <div class="tt-app" data-route={screen.name} onClick={onClick}>
      <div class="tt-outlet" ref={outlet}>
        <div key={screen.name} class="tt-route">
          <Outlet />
        </div>
      </div>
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
