import {
  createAudioManager,
  createDefaultAdapter,
  createHaptics,
  createLifecycle,
  createRng,
  injectKitStyles,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { render } from "preact";
import { App } from "./app";
import { CATALOG } from "./catalog";
import { installSfx } from "./feel";
import { bootServices } from "./shell/boot";
import { installTheme, PALETTE } from "./theme";

injectKitStyles();
installTheme();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: PALETTE.ink });

const audio = createAudioManager();
audio.installUnlock();
void installSfx(audio);
// Sound stops with the app in the background and comes back with it.
lifecycle.onPause(() => void audio.suspend());
lifecycle.onResume(() => void audio.resume());

const root = document.getElementById("app");
if (root) {
  const sandbox = import.meta.env.DEV ? (await import("./shell/sandbox")).SANDBOX_ENTRIES : [];
  const services = await bootServices({
    adapter: createDefaultAdapter(),
    audio,
    haptics: createHaptics(),
    lifecycle,
    rng: createRng(Date.now()),
    games: CATALOG,
    sandbox,
    systemReducedMotion: () => systemPrefersReducedMotion(),
  });
  render(<App services={services} />, root);
}
