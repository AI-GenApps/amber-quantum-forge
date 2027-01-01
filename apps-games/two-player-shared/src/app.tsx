import { type ScreenEntry, useCurrentScreen } from "@web-games/kit";
import { Suspense } from "preact/compat";
import { useCallback, useEffect, useState } from "preact/hooks";
import { lazy } from "./i18n/lazy";
import { Owner, RoomOwner } from "./online/Owner";
import { Dock } from "./shell/Dock";
import { bindMatchFullscreen } from "./shell/fullscreen";
import { appText } from "./shell/messages/app";
import { Notifications } from "./shell/Notifications";
import { type Routes as AppRoutes, TAB_NAMES } from "./shell/routes";
import { StatusView } from "./shell/StatusView";
import { type AppServices, effectiveReducedMotion, ServicesContext } from "./shell/services";
import { useStore } from "./shell/store";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/layout.css";
import "./styles/hud.css";

const PlayScreen = lazy(() =>
  import("./shell/PlayScreen").then((m) => ({ default: m.PlayScreen })),
);
const SettingsScreen = lazy(() =>
  import("./shell/SettingsScreen").then((m) => ({ default: m.SettingsScreen })),
);
const FavouritesScreen = lazy(() =>
  import("./shell/FavouritesScreen").then((m) => ({ default: m.FavouritesScreen })),
);
const ScoreScreen = lazy(() =>
  import("./shell/ScoreScreen").then((m) => ({ default: m.ScoreScreen })),
);
const Multiplayer = lazy(() =>
  import("./shell/Multiplayer").then((m) => ({ default: m.Multiplayer })),
);
const Home = lazy(() => import("./shell/Home").then((m) => ({ default: m.Home })));
const PreGame = lazy(() => import("./shell/PreGame").then((m) => ({ default: m.PreGame })));
const Party =
  import.meta.env.VITE_DUO_PARTY === "true"
    ? lazy(() => import("./online/party/Party").then(({ Party }) => ({ default: Party })))
    : null;
const Online = lazy(() => import("./online/Online").then(({ Online }) => ({ default: Online })));
function Routes({ screen }: { screen: ScreenEntry<AppRoutes> }) {
  switch (screen.name) {
    case "party":
      if (!Party) return <Home />;
      return (
        <Suspense
          fallback={<StatusView full label={appText.openingRoom} detail={appText.settingUp} />}
        >
          <Party {...screen.params} />
        </Suspense>
      );
    case "online":
      return (
        <Suspense
          fallback={<StatusView full label={appText.openingRoom} detail={appText.settingUp} />}
        >
          <Online {...screen.params} />
        </Suspense>
      );
    case "multiplayer":
      return <Multiplayer {...screen.params} />;
    case "home":
      return <Home />;
    case "card":
      return <PreGame {...screen.params} />;
    case "play":
      return <PlayScreen {...screen.params} />;
    case "favourites":
      return <FavouritesScreen />;
    case "score":
      return <ScoreScreen />;
    case "preference":
      return <SettingsScreen page={screen.params.page} />;
    case "settings":
      return <SettingsScreen />;
  }
}

/** The app root: provides the services, follows the router and routes the hardware back button. */
export function App({ services }: { services: AppServices }) {
  useEffect(() => bindMatchFullscreen(services.router), [services.router]);
  const [owner] = useState(() => new RoomOwner());
  useEffect(() => () => owner.close(), [owner]);
  const back = useCallback(() => {
    const request = document.querySelector("dialog.game-search[open],dialog.request-sheet[open]");
    const cancel = document.querySelector<HTMLButtonElement>("[data-back-action]");
    if (request) request.dispatchEvent(new Event("cancel", { cancelable: true }));
    else if (cancel && !document.querySelector("dialog[open]")) cancel.click();
    else if (owner.back) owner.back();
    else return services.router.handleBack();
    return true;
  }, [services.router, owner]);
  services.guard = back;
  const settings = useStore(services.settings);
  useEffect(() => services.lifecycle.onBack(back), [services.lifecycle, back]);
  const reduced = effectiveReducedMotion(services, settings);
  const screen = useCurrentScreen(services.router);
  const tab = TAB_NAMES.find((name) => name === screen.name);
  return (
    <ServicesContext.Provider value={services}>
      <div
        class={`duo-app${tab ? " duo-app--docked" : ""}${reduced ? " duo-reduced" : ""}`}
        data-reduced-motion={reduced}
      >
        <Owner.Provider value={owner}>
          <Notifications />
          {services.Motion && <services.Motion screen={screen.name} reduced={reduced} />}
          <Suspense fallback={<StatusView full label={appText.opening} />}>
            <Routes screen={screen} />
          </Suspense>
        </Owner.Provider>
        {tab ? <Dock active={tab} /> : null}
      </div>
    </ServicesContext.Provider>
  );
}
