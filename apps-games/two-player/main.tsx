import {
  createAudioManager,
  createDefaultAdapter,
  createHaptics,
  createLifecycle,
  createRng,
  injectKitStyles,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { appGames } from "@web-games/two-player-shared/catalog";
import { render } from "preact";
import { Suspense } from "preact/compat";
import { App } from "../two-player-shared/src/app";
import { installSfx } from "../two-player-shared/src/feel";
import { pickLanguage, ready, setLanguage } from "../two-player-shared/src/i18n";
import { lazy } from "../two-player-shared/src/i18n/lazy";
import { tvLink } from "../two-player-shared/src/online/tvLink";
import { bootServices } from "../two-player-shared/src/shell/boot";
import { startBrowser } from "../two-player-shared/src/shell/browser";
import { appText } from "../two-player-shared/src/shell/messages/app";
import { StatusView } from "../two-player-shared/src/shell/StatusView";
import { installTheme, PALETTE } from "../two-player-shared/src/theme";

import { installRecovery } from "./recover";

installRecovery();
const tvCode = tvLink(location.href);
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

if (location.pathname.replace(/\/$/, "") === "/tv") {
  await setLanguage(pickLanguage());
  await import("./tv/start");
} else {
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
      games: appGames,
      sandbox,
      systemReducedMotion: () => systemPrefersReducedMotion(),
    });
    await setLanguage(pickLanguage(services.settings.get().language));
    if (import.meta.env.VITE_DUO_GAMES) {
      let sync: import("./account/sync").Sync | undefined;
      try {
        if (document.cookie.includes("__Host-duo-member=1")) {
          const { restore } = await import("./account/sync");
          sync = await restore(services);
        }
      } catch {
        console.warn("Player account unavailable");
      }
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("duo-account");
        channel.onmessage = () => location.reload();
        window.addEventListener("pagehide", (e) => {
          if (!e.persisted) channel.close();
        });
      }
      const PlayerSettings = lazy(() =>
        import("./account/Settings").then((m) => ({ default: m.PlayerSettings })),
      );
      services.ProfileSettings = () => (
        <Suspense fallback={<StatusView inline label={appText.loadingProfile} />}>
          <PlayerSettings sync={sync} />
        </Suspense>
      );
    }
    if (import.meta.env.VITE_DUO_THEMES === "true") {
      const { install } = await import("../two-player-shared/src/themes/provider");
      await install(services, lifecycle);
    }
    if (party !== null) services.router.push("party", { invite: party });
    if (invite) services.router.push("online", { invite });
    if (
      !invite &&
      party === null &&
      /^\/multiplayer\/(?:lobby|standings|play\/[^/]+)\/*$/.test(location.pathname) &&
      import.meta.env.VITE_DUO_GAMES
    ) {
      const { resumeRoom } = await import("./resumeRoom");
      const route = await resumeRoom();
      if (route) services.router.push(route, { resume: true });
    }
    startBrowser(services);
    const Choose = tvCode
      ? (await import("../two-player-shared/src/online/party/ShowTv")).ChooseRoom
      : null;
    await ready();
    render(
      <>
        <App services={services} />
        {Choose && tvCode && <Choose code={tvCode} />}
      </>,
      root,
    );
  }
}
