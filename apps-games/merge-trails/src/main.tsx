import { App as CapacitorApp } from "@capacitor/app";
import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createRouter,
  injectKitStyles,
  shareContent,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import { createAnnouncer } from "./a11y/announcer";
import { App } from "./app/App";
import type { AppEnv } from "./app/AppContext";
import type { Routes } from "./app/routes";
import { synthFetch } from "./audio/synth";
import { GAME_BACKGROUND } from "./brand";
import { createFeedback } from "./feedback/feedback";
import { configFromEnv, createOnline } from "./online";
import { createServices } from "./services";
import { applyAppearance } from "./theme/appearance";
import { injectGameStyles } from "./theme/styles";

injectKitStyles();
injectGameStyles();
applyAppearance({ highContrast: false, colourBlind: false, reducedMotion: false });

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });

const audio = createAudioManager({ fetchBuffer: synthFetch, volumes: { master: 0.9 } });
const haptics = createHaptics();
const services = createServices();
const router = createRouter<Routes>("boot");
const env: AppEnv = {
  services,
  online: createOnline(services, {
    config: configFromEnv(),
    fetch: (url, init) => fetch(url, init),
    onWiped: () => router.reset("home"),
  }),
  router,
  lifecycle,
  audio,
  haptics,
  feedback: createFeedback({ audio, haptics }),
  announcer: createAnnouncer(),
  share: shareContent,
  exitApp: () => void CapacitorApp.exitApp(),
  systemReducedMotion: () => systemPrefersReducedMotion(),
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
