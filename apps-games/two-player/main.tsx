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
import { App } from "../two-player-shared/src/app";
import { installSfx } from "../two-player-shared/src/feel";
import { bootServices } from "../two-player-shared/src/shell/boot";
import { startBrowser } from "../two-player-shared/src/shell/browser";
import { installTheme, PALETTE } from "../two-player-shared/src/theme";

const invite =
  import.meta.env.VITE_DUO_GAMES && location.hash.startsWith("#join=")
    ? location.hash.slice(6)
    : null;
const party =
  import.meta.env.VITE_DUO_PARTY === "true" && location.hash.startsWith("#party=")
    ? location.hash.slice(7)
    : null;
if (location.hash || location.search) history.replaceState(null, "", location.pathname);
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
  const sandbox = import.meta.env.DEV
    ? (await import("../two-player-shared/src/shell/sandbox")).SANDBOX_ENTRIES
    : [];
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
  if (import.meta.env.MODE === "staging" && import.meta.env.VITE_DUO_THEMES === "true") {
    const { install } = await import("../two-player-shared/src/themes/provider");
    await install(services, lifecycle);
  }
  if (party !== null) services.router.push("party", { invite: party });
  if (invite) services.router.push("online", { invite });
  if (
    !invite &&
    party === null &&
    location.pathname.startsWith("/multiplayer/") &&
    import.meta.env.VITE_DUO_GAMES &&
    performance.getEntriesByType("navigation").some((e) => "type" in e && e.type === "reload")
  ) {
    const { restoreGuest } = await import("../two-player-shared/src/online/room");
    if (restoreGuest()) services.router.push("online", { resume: true });
    else if (import.meta.env.VITE_DUO_PARTY === "true") {
      const { saved } = await import("../two-player-shared/src/online/party/access");
      if (saved()) services.router.push("party", { resume: true });
    }
  }
  startBrowser(services);
  render(<App services={services} />, root);
}
