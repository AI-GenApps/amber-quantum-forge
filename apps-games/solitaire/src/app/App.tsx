import { useCurrentScreen } from "@web-games/kit";
import { useEffect, useRef } from "preact/hooks";
import { LiveRegion } from "../a11y/LiveRegion";
import { artUrl, tableSlot } from "../art/slots";
import { GlyphSprite } from "../cards/glyphs";
import { GameScreen } from "../game/GameScreen";
import { AccountScreen } from "../online/screens/AccountScreen";
import { LeaderboardScreen } from "../online/screens/LeaderboardScreen";
import { CollectionScreen } from "../screens/CollectionScreen";
import { CreditsScreen } from "../screens/CreditsScreen";
import { DailyScreen } from "../screens/DailyScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { HowToScreen } from "../screens/HowToScreen";
import { OnboardingScreen } from "../screens/OnboardingScreen";
import { PickerScreen } from "../screens/PickerScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { StatsScreen } from "../screens/StatsScreen";
import { useProfile } from "../state/profile";
import { applyAppearance, cardVars, effectiveTable } from "../theme/apply";
import { type AppEnv, AppProvider } from "./AppContext";
import type { Routes } from "./routes";

type Entry = ReturnType<typeof useCurrentScreen<Routes>>;

function Screens({ entry, serial }: { entry: Entry; serial: number }) {
  switch (entry.name) {
    case "onboarding":
      return <OnboardingScreen />;
    case "home":
      return <HomeScreen />;
    case "picker":
      return <PickerScreen variant={entry.params?.variant} />;
    case "game":
      return <GameScreen key={serial} params={entry.params} />;
    case "daily":
      return <DailyScreen />;
    case "stats":
      return <StatsScreen />;
    case "collection":
      return <CollectionScreen />;
    case "settings":
      return <SettingsScreen />;
    case "howto":
      return <HowToScreen variant={entry.params?.variant} />;
    case "credits":
      return <CreditsScreen />;
    case "account":
      return <AccountScreen />;
    case "leaderboard":
      return <LeaderboardScreen variant={entry.params?.variant} date={entry.params?.date} />;
    default:
      return <HomeScreen />;
  }
}

function Shell({ env }: { env: AppEnv }) {
  const entry = useCurrentScreen(env.router);
  const profile = useProfile(env.profile);
  const s = profile.settings;
  const serial = useRef({ entry: entry as unknown, n: 0 });
  if (serial.current.entry !== entry) serial.current = { entry, n: serial.current.n + 1 };

  const appearance = {
    tableTheme: s.tableTheme,
    cardFace: s.cardFace,
    highContrast: s.highContrast,
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: appearance is derived from these three settings
  useEffect(() => applyAppearance(appearance), [s.tableTheme, s.cardFace, s.highContrast]);

  const table = effectiveTable(appearance);
  const art = s.highContrast ? undefined : artUrl(tableSlot(table.id));
  const reduced = s.reducedMotion || env.systemReducedMotion();
  const style: Record<string, string> = {
    ...cardVars(appearance),
    "--table-base": table.base,
    "--table-raised": table.raised,
    "--table-shadow": table.shadow,
    "--table-art": art ? `url(${art})` : "none",
  };
  return (
    <div
      class="app"
      style={style}
      data-table={table.id}
      data-face={s.cardFace}
      data-motion={reduced ? "reduced" : "full"}
      data-contrast={s.highContrast ? "high" : "normal"}
      data-large-index={s.largeIndex ? "on" : "off"}
      data-screen-name={entry.name}
    >
      <GlyphSprite />
      <Screens entry={entry} serial={serial.current.n} />
      <LiveRegion announcer={env.announcer} />
    </div>
  );
}

export function App({ env }: { env: AppEnv }) {
  return (
    <AppProvider value={env}>
      <Shell env={env} />
    </AppProvider>
  );
}
