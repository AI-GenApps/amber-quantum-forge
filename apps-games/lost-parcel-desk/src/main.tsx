import { App as CapacitorApp } from "@capacitor/app";
import {
  configureGamePrivacy,
  createDefaultAdapter,
  createLifecycle,
  createPlayablesRuntime,
  injectKitStyles,
  shareContent,
} from "@web-games/kit";
import { render } from "preact";
import { App } from "./App";
import { createPreload } from "./boot/preload";
import { bindAudioLifecycle, createFeedback } from "./feedback/feedback";
import { createAppRouter } from "./nav";
import { bindGameLifecycle, createServices, loadServices } from "./state/services";
import { createIntervalTick } from "./state/ticker";
import "./styles.css";
import "./screens.css";
import "./post.css";
import "./motion.css";
import "./onboarding/onboarding.css";
import { PALETTE } from "./theme/tokens";

const playables =
  import.meta.env.MODE === "youtube"
    ? createPlayablesRuntime({ gameId: "lost-parcel-desk" })
    : undefined;
if (!playables) configureGamePrivacy("lost-parcel-desk");
injectKitStyles();
const lifecycle = playables?.lifecycle ?? createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: PALETTE.night });

const services = createServices(playables?.adapter ?? createDefaultAdapter(), {
  tick: createIntervalTick(),
});
bindGameLifecycle(services.game, lifecycle);
const feedback = createFeedback({ settings: services.settings });
playables?.bindAudio([feedback.audio.sfx, feedback.audio.ambience]);
feedback.audio.start();
bindAudioLifecycle(feedback.audio, lifecycle);
if (!playables) void loadServices(services);

const root = document.getElementById("app");
if (root) {
  render(
    <App
      app={{
        router: createAppRouter(),
        game: services.game,
        settings: services.settings,
        clock: () => new Date(),
        share: shareContent,
        lifecycle,
        ...(playables ? {} : { exitApp: () => void CapacitorApp.exitApp() }),
        preload: createPreload(),
        ...(playables
          ? {
              playables,
              ready: async () => {
                await playables.adapter.ready();
                await loadServices(services);
              },
            }
          : {}),
        outcome: { last: null },
        feedback,
      }}
    />,
    root,
  );
}
