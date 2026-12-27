import { useCurrentScreen } from "@web-games/kit";
import { lazy, Suspense } from "preact/compat";
import { useEffect } from "preact/hooks";
import { Home } from "./shell/Home";
import { PlayScreen } from "./shell/PlayScreen";
import { PreGame } from "./shell/PreGame";
import { SettingsScreen } from "./shell/SettingsScreen";
import { type AppServices, effectiveReducedMotion, ServicesContext } from "./shell/services";
import { useStore } from "./shell/store";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/layout.css";

const Online = lazy(() => import("./online/Online").then(({ Online }) => ({ default: Online })));
function Routes({ services }: { services: AppServices }) {
  const screen = useCurrentScreen(services.router);
  switch (screen.name) {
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
    case "settings":
      return <SettingsScreen />;
  }
}

/** The app root: provides the services, follows the router and routes the hardware back button. */
export function App({ services }: { services: AppServices }) {
  const settings = useStore(services.settings);
  useEffect(() => services.lifecycle.onBack(() => services.router.handleBack()), [services]);
  const reduced = effectiveReducedMotion(services, settings);
  return (
    <ServicesContext.Provider value={services}>
      <div class={`duo-app${reduced ? " duo-reduced" : ""}`} data-reduced-motion={reduced}>
        <Routes services={services} />
      </div>
    </ServicesContext.Provider>
  );
}
