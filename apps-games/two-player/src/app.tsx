import { type ScreenEntry, useCurrentScreen } from "@web-games/kit";
import { lazy, Suspense } from "preact/compat";
import { useEffect, useState } from "preact/hooks";
import { Owner, RoomOwner } from "./online/Owner";
import { Dock } from "./shell/Dock";
import { FavouritesScreen } from "./shell/FavouritesScreen";
import { bindMatchFullscreen } from "./shell/fullscreen";
import { Home } from "./shell/Home";
import { PlayScreen } from "./shell/PlayScreen";
import { PreGame } from "./shell/PreGame";
import { type Routes as AppRoutes, TAB_NAMES } from "./shell/routes";
import { ScoreScreen } from "./shell/ScoreScreen";
import { SettingsScreen } from "./shell/SettingsScreen";
import { type AppServices, effectiveReducedMotion, ServicesContext } from "./shell/services";
import { useStore } from "./shell/store";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/layout.css";
import "./styles/hud.css";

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
        <Suspense fallback={<div class="duo-loading">Opening party…</div>}>
          <Party {...screen.params} />
        </Suspense>
      );
    case "online":
      return (
        <Suspense fallback={<div class="duo-loading">Opening room…</div>}>
          <Online {...screen.params} />
        </Suspense>
      );
    case "home":
      return <Home />;
    case "card":
      return <PreGame slug={screen.params.slug} />;
    case "play":
      return <PlayScreen {...screen.params} />;
    case "favourites":
      return <FavouritesScreen />;
    case "score":
      return <ScoreScreen />;
    case "settings":
      return <SettingsScreen />;
  }
}

/** The app root: provides the services, follows the router and routes the hardware back button. */
export function App({ services }: { services: AppServices }) {
  useEffect(() => bindMatchFullscreen(services.router), [services.router]);
  const [owner] = useState(() => new RoomOwner());
  useEffect(() => () => owner.close(), [owner]);
  const settings = useStore(services.settings);
  useEffect(
    () =>
      services.lifecycle.onBack(() =>
        owner.back ? (owner.back(), true) : services.router.handleBack(),
      ),
    [services, owner],
  );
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
          <Routes screen={screen} />
        </Owner.Provider>
        {tab ? <Dock active={tab} /> : null}
      </div>
    </ServicesContext.Provider>
  );
}
