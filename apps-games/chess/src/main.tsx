import { App as CapacitorApp } from "@capacitor/app";
import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createMotion,
  createRouter,
  injectKitStyles,
  shareContent,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import { createAnnouncer } from "./a11y/announcer";
import { App } from "./app/App";
import type { AppEnv } from "./app/AppContext";
import { createBoot } from "./app/boot";
import type { Routes } from "./app/routes";
import { MUSIC_BUS_VOLUME } from "./audio/sounds";
import { createFeedback } from "./feedback/feedback";
import { createServices } from "./services";
import { realTiming } from "./services/timing";
import { injectGameStyles } from "./theme/styles";
import { applyGameTheme } from "./theme/tokens";

injectKitStyles();
injectGameStyles();
applyGameTheme(false, false);

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: "#2A1B12" });

const services = createServices();
const audio = createAudioManager({ volumes: { music: MUSIC_BUS_VOLUME } });
const haptics = createHaptics();
const env: AppEnv = {
  services,
  router: createRouter<Routes>("boot"),
  motion: createMotion(() =>
    services.settings.effectiveReducedMotion(systemPrefersReducedMotion()),
  ),
  lifecycle,
  audio,
  haptics,
  feedback: createFeedback({ audio, haptics }),
  announcer: createAnnouncer(),
  timing: realTiming(),
  share: shareContent,
  boot: createBoot(services, { audio }),
  exitApp: () => void CapacitorApp.exitApp(),
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
