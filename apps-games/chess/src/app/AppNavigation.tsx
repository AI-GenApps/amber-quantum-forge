import { Icon, type IconName } from "../components/icons";
import { t } from "../strings";
import { useApp } from "./AppContext";
import type { Routes } from "./routes";

type RouteName = keyof Routes;
type NavigationRoute = "home" | "stats" | "history" | "howto" | "settings";

const NAVIGATION: ReadonlyArray<{
  readonly route: NavigationRoute;
  readonly icon: IconName;
  readonly label: "common.home" | "home.stats" | "home.history" | "home.howto" | "home.settings";
}> = [
  { route: "home", icon: "home", label: "common.home" },
  { route: "stats", icon: "stats", label: "home.stats" },
  { route: "history", icon: "history", label: "home.history" },
  { route: "howto", icon: "book", label: "home.howto" },
  { route: "settings", icon: "settings", label: "home.settings" },
];

const TAB_ROOTS = new Set<RouteName>(["home", "stats", "history", "howto", "settings"]);
const NAV_HIDDEN_SCREENS = new Set<RouteName>([
  "boot",
  "designPicker",
  "onboarding",
  "setup",
  "game",
  "puzzle",
  "dailyPlay",
  "trainingRun",
  "replay",
  "onlineRoom",
  "onlineGame",
]);

export const appNavigationIsVisible = (screen: RouteName): boolean =>
  !NAV_HIDDEN_SCREENS.has(screen);

/** Pages pushed on top of Settings; the Settings tab stays highlighted on them. */
const isSettingsChild = (screen: RouteName): boolean =>
  screen === "about" || screen === "settingsSection";

const activeRoute = (screen: RouteName): NavigationRoute | null => {
  if (isSettingsChild(screen)) return "settings";
  return TAB_ROOTS.has(screen) ? (screen as NavigationRoute) : null;
};

const makeHomeBase = (router: ReturnType<typeof useApp>["router"]): void => {
  if (!router.popTo("home")) router.reset("home");
};

function pushRoute(router: ReturnType<typeof useApp>["router"], route: NavigationRoute): void {
  switch (route) {
    case "home":
      router.reset("home");
      break;
    case "stats":
      router.push("stats");
      break;
    case "history":
      router.push("history");
      break;
    case "howto":
      router.push("howto", { page: "board" });
      break;
    case "settings":
      router.push("settings");
      break;
  }
}

function replaceRoute(router: ReturnType<typeof useApp>["router"], route: NavigationRoute): void {
  switch (route) {
    case "home":
      router.reset("home");
      break;
    case "stats":
      router.replace("stats");
      break;
    case "history":
      router.replace("history");
      break;
    case "howto":
      router.replace("howto", { page: "board" });
      break;
    case "settings":
      router.replace("settings");
      break;
  }
}

function navigateToRoute(
  router: ReturnType<typeof useApp>["router"],
  current: { readonly name: RouteName; readonly params: unknown },
  route: NavigationRoute,
): void {
  if (route === "home") {
    router.reset("home");
    return;
  }

  if (isSettingsChild(current.name)) {
    if (route === "settings" && router.popTo("settings")) return;
    makeHomeBase(router);
    pushRoute(router, route);
    return;
  }

  if (TAB_ROOTS.has(current.name)) {
    if (current.name === route) {
      if (route === "howto") {
        const params = current.params as Routes["howto"];
        if (params?.page !== "board") replaceRoute(router, route);
      }
      return;
    }
    if (!router.stack.some((entry) => entry.name === "home")) {
      router.reset("home");
      pushRoute(router, route);
      return;
    }
    if (current.name === "home") pushRoute(router, route);
    else replaceRoute(router, route);
    return;
  }

  makeHomeBase(router);
  pushRoute(router, route);
}

export function AppNavigation({
  screen,
  onNavigate,
}: {
  readonly screen: { readonly name: RouteName; readonly params: unknown };
  readonly onNavigate: () => void;
}) {
  const { router } = useApp();
  const selected = activeRoute(screen.name);
  return (
    <nav class="ch-app-nav" aria-label={t("common.mainNavigation")}>
      <div class="ch-app-nav-items">
        {NAVIGATION.map((entry) => (
          <button
            key={entry.route}
            type="button"
            class="ch-app-nav-item"
            data-route={entry.route}
            aria-current={selected === entry.route ? "page" : undefined}
            onClick={() => {
              navigateToRoute(router, screen, entry.route);
              onNavigate();
            }}
          >
            <Icon name={entry.icon} size={19} />
            <span>{t(entry.label)}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
