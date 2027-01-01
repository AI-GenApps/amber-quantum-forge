import { recoverText } from "../two-player-shared/src/messages/recover";
import { release } from "../two-player-shared/src/online/release";

export function installRecovery() {
  if (
    (
      window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }
    ).Capacitor?.isNativePlatform?.()
  )
    return;
  const key = "duo.release";
  const dialog = document.querySelector<HTMLDialogElement>("#release")!;
  const retry = dialog.querySelector("button")!;
  const keep = dialog.querySelectorAll("button")[1]!;
  let reloading = false;
  release.restore = history.state?.roomScreen;
  function reload(automatic: boolean) {
    if (!navigator.onLine) return false;
    try {
      if (automatic && Date.now() - Number(sessionStorage.getItem(key)) < 60000) return false;
      sessionStorage.setItem(key, String(Date.now()));
      const roomScreen = release.current?.() ?? release.restore;
      const opening = roomScreen?.room && /^\/multiplayer\/(create|join)$/.test(location.pathname);
      history.replaceState(
        { ...history.state, roomScreen },
        "",
        opening ? "/multiplayer/lobby" : location.href,
      );
    } catch {
      if (automatic) return false;
    }
    reloading = true;
    location.reload();
    return true;
  }
  function recover() {
    if (reloading || dialog.open) return;
    const local = !!document.querySelector(".duo-match");
    if (!local && reload(true)) return;
    keep.hidden = !local;
    keep.textContent = recoverText.keep;
    retry.textContent = recoverText.retry;
    dialog.querySelector("p")!.textContent =
      (navigator.onLine ? recoverText.failed : recoverText.offline) +
      (local ? " " + recoverText.interrupts : "");
    dialog.showModal();
  }
  dialog.oncancel = (e) => {
    if (keep.hidden) e.preventDefault();
  };
  keep.onclick = () => dialog.close();
  retry.onclick = () => {
    if (!reload(false)) dialog.querySelector("p")!.textContent = recoverText.offline;
  };
  release.recover = recover;
  window.addEventListener("vite:preloadError", (event) => {
    const error = "payload" in event ? event.payload : undefined;
    if (
      error instanceof Error &&
      /\/assets\/(SearchResults|instructions|rules|(?:[\w-]+\.)?(?:es|pt))-[\w-]+\.js\b/.test(
        error.message,
      )
    )
      return;
    recover();
  });
}
