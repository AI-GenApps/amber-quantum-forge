import { App as CapacitorApp } from "@capacitor/app";
import {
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
import { type AppEnv, realTiming } from "./app/AppContext";
import { createBoot } from "./app/boot";
import type { Routes } from "./app/routes";
import { GAME_BACKGROUND } from "./brand";
import { createFeedback } from "./feedback/feedback";
import { createSynth } from "./feedback/synth";
import { createSession } from "./game/session";
import { createOnline, onlineHooks } from "./online/online";
import { createServices } from "./services";
import { injectGameStyles } from "./theme/styles";

injectKitStyles();
injectGameStyles();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });

const services = createServices();
const online = createOnline(services);
const hooks = onlineHooks(online);
const synth = createSynth();
const haptics = createHaptics();
const feedback = createFeedback({ synth, haptics });
const announcer = createAnnouncer();
const reducedMotion = (): boolean =>
  services.settings.effectiveReducedMotion(systemPrefersReducedMotion());

const env: AppEnv = {
  services,
  online,
  session: createSession({
    services,
    reduced: reducedMotion,
    after: realTiming.after,
    emit: feedback.emit,
    say: announcer.say,
    onRunEnded: hooks.runEnded,
  }),
  router: createRouter<Routes>("boot"),
  motion: createMotion(reducedMotion),
  lifecycle,
  synth,
  haptics,
  feedback,
  announcer,
  timing: realTiming,
  reducedMotion,
  share: shareContent,
  boot: createBoot(services, online),
  exitApp: () => void CapacitorApp.exitApp(),
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
