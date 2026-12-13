import { systemPrefersReducedMotion, useCurrentScreen } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { GameScreen } from "../game/GameScreen";
import { HowToScreen } from "../howto/HowToScreen";
import { BookScreen } from "../screens/BookScreen";
import { BootScreen } from "../screens/BootScreen";
import { CreditsScreen } from "../screens/CreditsScreen";
import { DailyScreen } from "../screens/DailyScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { injectGameStyles } from "../theme/styles";
import { applyGameTheme, themeFor, tileVars } from "../theme/tokens";
import { AppContext, type AppEnv, useApp } from "./AppContext";
import { useViewSettings } from "./hooks";

function Outlet({ ready }: { readonly ready: boolean }) {
  const { router } = useApp();
  const screen = useCurrentScreen(router);
  if (!ready) return <BootScreen />;
  switch (screen.name) {
    case "game":
      return <GameScreen mode={screen.params.mode} />;
    case "daily":
      return <DailyScreen />;
    case "stats":
      return <StatsScreen />;
    case "book":
      return <BookScreen />;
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
  const env = useApp();
  const { router, lifecycle, feedback, announcer } = env;
  const settings = useViewSettings();
  const screen = useCurrentScreen(router);
  const [ready, setReady] = useState(false);
  const outlet = useRef<HTMLDivElement>(null);
  const token = useRef({ entry: screen, key: 0 });
  if (token.current.entry !== screen) token.current = { entry: screen, key: token.current.key + 1 };
  const theme = themeFor(settings);
  const reduced = settings.reducedMotion || systemPrefersReducedMotion();

  useEffect(() => {
    injectGameStyles();
    let alive = true;
    void env.boot().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [env]);

  useEffect(() => applyGameTheme(settings), [settings]);

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme.tokens.colorBackground);
    void lifecycle?.setupDisplay({
      lockPortrait: true,
      statusBarColor: theme.tokens.colorBackground,
    });
  }, [lifecycle, theme.tokens.colorBackground]);

  useEffect(() => feedback.syncSettings(settings), [feedback, settings]);

  useEffect(
    () => lifecycle?.onResume(() => void env.online?.resume().catch(() => undefined)),
    [lifecycle, env.online],
  );

  useEffect(
    () =>
      lifecycle?.onBack(() => router.handleBack(), {
        ...(env.exitApp ? { onExit: env.exitApp } : {}),
      }),
    [lifecycle, router, env.exitApp],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: every route change scrolls back to the top
  useEffect(() => {
    if (outlet.current) outlet.current.scrollTop = 0;
  }, [screen]);

  useEffect(() => () => announcer.clear(), [announcer]);

  return (
    <div
      class="ef-app"
      data-reduced={reduced ? "true" : "false"}
      data-contrast={settings.highContrast ? "true" : "false"}
      data-colorblind={settings.colorBlind ? "true" : "false"}
      style={tileVars(theme.tiles)}
    >
      <div class="ef-outlet" ref={outlet} data-route={screen.name}>
        <main class="ef-route" key={token.current.key}>
          <Outlet ready={ready} />
        </main>
      </div>
      <LiveRegion announcer={announcer} />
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
