import {
  configureGamePrivacy,
  createAudioManager,
  createHaptics,
  createLifecycle,
  createPlayablesRuntime,
  createPlaygamaRuntime,
  createRouter,
  injectKitStyles,
  shareContent,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import pkg from "../package.json";
import { createAnnouncer } from "./a11y/announcer";
import { App } from "./app/App";
import type { AppEnv } from "./app/env";
import type { Routes } from "./app/routes";
import { fetchSynth, preloadSounds } from "./audio/sounds";
import { createFeedback } from "./feedback/feedback";
import { createGameOnline } from "./online/create";
import { createServices } from "./state/services";
import { applyPalette } from "./theme/apply";
import { DEFAULT_PALETTE } from "./theme/palettes";
import { injectGameStyles } from "./theme/styles";

const playables =
  import.meta.env.MODE === "youtube" ? createPlayablesRuntime({ gameId: "drop-fuse" }) : undefined;
const playgama = playables ? null : createPlaygamaRuntime();
if (!playables && !playgama) configureGamePrivacy("drop-fuse");
injectKitStyles();
injectGameStyles();
applyPalette(DEFAULT_PALETTE, systemPrefersReducedMotion());

const lifecycle = playables?.lifecycle ?? playgama?.lifecycle ?? createLifecycle();
if (!playgama) {
  void (lifecycle as ReturnType<typeof createLifecycle>).setupDisplay({
    lockPortrait: true,
    statusBarColor: DEFAULT_PALETTE.tokens.colorBackground ?? "#1F1236",
  });
}

const services = createServices(
  playables ? { adapter: playables.adapter } : playgama ? { adapter: playgama.storage } : {},
);
const audio = createAudioManager({ fetchBuffer: fetchSynth });
playgama?.attachAudio(audio);
const haptics = createHaptics();
playables?.bindAudio([audio]);

const env: AppEnv = {
  services,
  online: createGameOnline({ services, env: playables || playgama ? {} : import.meta.env }),
  router: createRouter<Routes>("boot"),
  lifecycle,
  audio,
  haptics,
  feedback: createFeedback({ audio, haptics }),
  announcer: createAnnouncer(),
  reducedMotion: () => services.settings.effectiveReducedMotion(systemPrefersReducedMotion()),
  share: shareContent,
  prepare: () => preloadSounds(audio),
  version: pkg.version,
  ...(playables ? { playables } : {}),
  playgama,
};

const root = document.getElementById("app");
if (root) render(<App env={env} />, root);
