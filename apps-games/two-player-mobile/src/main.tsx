import { Capacitor } from "@capacitor/core";
import {
  createAudioManager,
  createDefaultAdapter,
  createHaptics,
  createLifecycle,
  createRng,
  injectKitStyles,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { CATALOG } from "@web-games/two-player-shared/catalog";
import { render } from "preact";
import { installSfx } from "../../two-player-shared/src/feel";
import { newMatchSeed } from "../../two-player-shared/src/loop/rng";
import { hidden } from "../../two-player-shared/src/online/capabilities";
import { mobileRooms } from "../../two-player-shared/src/online/origin";
import { bootServices } from "../../two-player-shared/src/shell/boot";
import { installTheme, PALETTE } from "../../two-player-shared/src/theme";
import { register } from "./launch";
import { Root } from "./Root";

if (Capacitor.getPlatform() === "android")
  mobileRooms.cast = async () => (await import("./cast")).load();
void register().catch(() => console.warn("Could not register phone actions"));
injectKitStyles();
installTheme();

const lifecycle = createLifecycle();
void lifecycle.setupDisplay({ lockPortrait: true, statusBarColor: PALETTE.ink });

const audio = createAudioManager();
audio.installUnlock();
void installSfx(audio);
lifecycle.onPause(() => void audio.suspend());
lifecycle.onResume(() => void audio.resume());

const root = document.getElementById("app");
if (root) {
  const services = await bootServices({
    adapter: createDefaultAdapter(),
    audio,
    haptics: createHaptics(),
    lifecycle,
    rng: createRng(Date.now()),
    games: CATALOG,

    systemReducedMotion: () => systemPrefersReducedMotion(),
  });

  const key = "thumb.match";
  const [slug, mode] = localStorage.getItem(key)?.split("/") ?? [];
  if (
    slug &&
    !hidden.has(slug) &&
    CATALOG.some((g) => g.slug === slug) &&
    (mode === "bot" || mode === "friend")
  )
    services.router.push("play", {
      slug,
      mode,
      seed: newMatchSeed(),
      level: mode === "bot" ? 2 : null,
      recover: true,
    });
  services.router.subscribe((screen) => {
    if (screen.name === "play" && !hidden.has(screen.params.slug))
      localStorage.setItem(key, screen.params.slug + "/" + screen.params.mode);
    else localStorage.removeItem(key);
  });
  render(<Root services={services} />, root);
}
