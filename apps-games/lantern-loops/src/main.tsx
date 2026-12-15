import { App as CapacitorApp } from "@capacitor/app";
import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createMotion,
  createPlayablesRuntime,
  createRouter,
  injectKitStyles,
  shareContent,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import { App } from "./App";
import type { AppEnv } from "./app/AppContext";
import { createBoot } from "./app/boot";
import type { Routes } from "./app/routes";
import { MUSIC_BUS_VOLUME } from "./audio/sounds";
import { createFeedbackBus } from "./feedback/events";
import { createServices } from "./services";
import { injectGameStyles } from "./theme/styles";
import { applyGameTheme } from "./theme/tokens";

injectKitStyles();
injectGameStyles();
applyGameTheme(false);

const playables =
  import.meta.env.MODE === "youtube"
    ? createPlayablesRuntime({ gameId: "lantern-loops" })
    : undefined;
const appLifecycle = playables?.lifecycle ?? createLifecycle();
void appLifecycle.setupDisplay({ lockPortrait: true, statusBarColor: "#12132E" });

const services = createServices(playables ? { adapter: playables.adapter } : {});
const baseBoot = createBoot(services);
const audio = createAudioManager({ volumes: { music: MUSIC_BUS_VOLUME } });
playables?.bindAudio([audio]);
const env: AppEnv = {
  services,
  router: createRouter<Routes>("boot"),
  motion: createMotion(() =>
    services.settings.effectiveReducedMotion(systemPrefersReducedMotion()),
  ),
  lifecycle: appLifecycle,
  audio,
  haptics: createHaptics(),
  feedback: createFeedbackBus(),
  share: shareContent,
  boot:
    import.meta.env.DEV && !playables
      ? async (onProgress) => {
          await baseBoot(onProgress);
          const { applyQaParams } = await import("./qa/devParams");
          await applyQaParams(services, window.location.search);
        }
      : async (onProgress) => {
          await playables?.adapter.ready();
          await baseBoot(onProgress);
        },
  exitApp: playables ? () => undefined : () => void CapacitorApp.exitApp(),
  ...(playables ? { playables } : {}),
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
