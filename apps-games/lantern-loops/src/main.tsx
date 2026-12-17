import { App as CapacitorApp } from "@capacitor/app";
import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createMotion,
  createPlaygamaRuntime,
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

const playgama = createPlaygamaRuntime();
const lifecycle = playgama ? playgama.lifecycle : createLifecycle();
if (!playgama) {
  void (lifecycle as ReturnType<typeof createLifecycle>).setupDisplay({
    lockPortrait: true,
    statusBarColor: "#12132E",
  });
}

const services = createServices(playgama ? { adapter: playgama.storage } : {});
const audio = createAudioManager({ volumes: { music: MUSIC_BUS_VOLUME } });
playgama?.attachAudio(audio);
const rawBoot = createBoot(services);
const baseBoot: AppEnv["boot"] = async (onProgress) => {
  await playgama?.initialize();
  await rawBoot(onProgress);
};
const env: AppEnv = {
  services,
  router: createRouter<Routes>("boot"),
  motion: createMotion(() =>
    services.settings.effectiveReducedMotion(systemPrefersReducedMotion()),
  ),
  lifecycle,
  audio,
  haptics: createHaptics(),
  feedback: createFeedbackBus(),
  share: shareContent,
  boot: import.meta.env.DEV
    ? async (onProgress) => {
        await baseBoot(onProgress);
        const { applyQaParams } = await import("./qa/devParams");
        await applyQaParams(services, window.location.search);
      }
    : baseBoot,
  exitApp: playgama ? () => undefined : () => void CapacitorApp.exitApp(),
  playgama,
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
