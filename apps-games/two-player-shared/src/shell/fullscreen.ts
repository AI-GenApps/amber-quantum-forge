import type { AppServices } from "./services";

type WebKitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

type WebKitElement = HTMLElement & {
  webkitRequestFullscreen?: () => void;
};

export function bindMatchFullscreen(router: AppServices["router"]) {
  const page: WebKitDocument = document;
  const root: WebKitElement | null = page.getElementById("app");
  if (!root) return;
  const current = () => page.fullscreenElement ?? page.webkitFullscreenElement;
  let playing = false;
  let requested = false;

  async function enter() {
    if (current() || window.matchMedia?.("(display-mode: fullscreen)").matches) return;
    requested = true;
    try {
      if (root?.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
      else root?.webkitRequestFullscreen?.();
    } catch (error) {
      requested = false;
      console.debug("Playing in the browser window", error);
    }
  }

  async function leave() {
    if (!requested || current() !== root) return;
    requested = false;
    try {
      if (page.exitFullscreen) await page.exitFullscreen();
      else page.webkitExitFullscreen?.();
    } catch (error) {
      console.debug("Could not close match fullscreen", error);
    }
  }

  const changed = () => {
    if (!playing) void leave();
    if (!current()) requested = false;
  };
  page.addEventListener("fullscreenchange", changed);
  page.addEventListener("webkitfullscreenchange", changed);
  const unsubscribe = router.subscribe(({ name }) => {
    if (playing === (name === "play")) return;
    playing = name === "play";
    if (playing) void enter();
    else void leave();
  });
  return () => {
    unsubscribe();
    page.removeEventListener("fullscreenchange", changed);
    page.removeEventListener("webkitfullscreenchange", changed);
    playing = false;
    void leave();
  };
}
