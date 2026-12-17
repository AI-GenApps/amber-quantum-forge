import {
  createAudioManager,
  createHaptics,
  createLifecycle,
  createRouter,
  injectKitStyles,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import { createAnnouncer } from "./a11y/announcer";
import { App } from "./app/App";
import type { AppEnv } from "./app/AppContext";
import type { Routes } from "./app/routes";
import { mountPixiArena } from "./arena/pixiArena";
import { warmArena } from "./arena/warm";
import { synthFetch } from "./audio/synth";
import { GAME_BACKGROUND } from "./brand";
import { TestHook } from "./dev/testHook";
import { createFeedback } from "./feedback/feedback";
import { configFromEnv, createOnline } from "./online";
import { createPortal, OFFLINE_CONFIG, offlineFetch } from "./portal";
import { PORTAL_BUILD } from "./portal/flag";
import { gateFrames } from "./portal/frames";
import { createServices } from "./save/services";
import { injectGameStyles } from "./styles";
import { applyAppearance } from "./theme/appearance";

injectKitStyles();
injectGameStyles();
applyAppearance({ highContrast: false, reducedMotion: false, leftHanded: false });

const query = new URLSearchParams(location.search);
// The test hook (`window.__cc`) can drive the battle and so could forge a leaderboard run: it and the
// perf overlay exist only in dev builds (the e2e servers are Vite dev servers), never in production.
const devTools = import.meta.env.DEV;

// A portal build (Playgama, CrazyGames, itch.io, YouTube Playables) swaps in the portal's lifecycle, save and
// mute switch, and plays offline. The default build has no portal and runs exactly as before.
const portal = createPortal();
const lifecycle = portal?.lifecycle ?? createLifecycle();
// The store apps are portrait only (the manifest and Info.plist say so too); the lock is a no-op on the web
// and in portal builds, whose lifecycle is not native.
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: GAME_BACKGROUND });
const audio = createAudioManager({ fetchBuffer: synthFetch, volumes: { master: 0.9 } });
portal?.attachAudio(audio);
const haptics = createHaptics();
const hook = devTools ? new TestHook() : undefined;
if (hook) (window as unknown as { __cc: TestHook }).__cc = hook;

const frameScheduler: AppEnv["frames"] = (callback) => {
  const id = requestAnimationFrame(callback);
  return () => cancelAnimationFrame(id);
};

const services = createServices(portal?.storage ? { adapter: portal.storage } : {});
const router = createRouter<Routes>("boot");
const env: AppEnv = {
  services,
  online: createOnline(services, {
    config: portal ? OFFLINE_CONFIG : configFromEnv(),
    fetch: portal ? offlineFetch : (url, init) => fetch(url, init),
    // "Also erase on this device" wiped the save: start over from the first screen.
    onWiped: () => router.reset("onboarding"),
  }),
  router,
  lifecycle,
  audio,
  haptics,
  feedback: createFeedback({ audio, haptics }),
  announcer: createAnnouncer(),
  mount: mountPixiArena,
  frames: portal ? gateFrames(frameScheduler, lifecycle) : frameScheduler,
  systemReducedMotion: () => systemPrefersReducedMotion(),
  showPerf: devTools && (query.has("perf") || query.has("stress")),
  ...(hook ? { hook } : {}),
  ...(portal ? { portal } : {}),
};

// After the first paint, fetch the arena's lazy chunks and art so play never waits on the network.
const idle: (callback: () => void) => unknown =
  "requestIdleCallback" in window
    ? (callback) => window.requestIdleCallback(callback, { timeout: 3000 })
    : (callback) => setTimeout(callback, 800);
idle(() => {
  void warmArena().finally(() => {
    if (hook) hook.warmed = true;
  });
});

// Production web only: the service worker keeps every file of the build, so the game reloads and plays
// with no network after one visit. A failure to register changes nothing: the game just needs the network.
// Not in the store apps: they already ship every file, and a worker answering from its cache first would
// keep showing the old build after an app update (WKWebView does not run one on capacitor:// anyway).
// Portal builds have none either: portals serve the game from a CDN path inside an iframe, where it misbehaves.
if (import.meta.env.PROD && !PORTAL_BUILD && !lifecycle.isNative && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch(() => undefined);
  });
}

const root = document.getElementById("app");
if (root) {
  render(
    <App
      env={env}
      {...(devTools && query.has("stress") ? { entry: { kind: "stress" as const } } : {})}
    />,
    root,
  );
}
