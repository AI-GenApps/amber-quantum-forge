import { Capacitor } from "@capacitor/core";
import { useLayoutEffect, useRef } from "preact/hooks";
import { mobileText } from "../../two-player-shared/src/messages/mobile";
import { android, ios } from "../release.json";

export function Notice({
  message,
  url,
  close,
}: {
  message: string;
  url?: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const store: string | null = Capacitor.getPlatform() === "ios" ? ios.storeUrl : android.storeUrl;
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog class="phone-sheet" ref={ref} onCancel={close} aria-label={message}>
      <div class="phone-stack">
        <h2>{message}</h2>
        {url && store && (
          <a class="duo-button duo-button--primary" href={store}>
            {mobileText.update}
          </a>
        )}
        {url && (
          <a class="duo-button" href={url}>
            {mobileText.browser}
          </a>
        )}
        <button type="button" class="duo-link" onClick={close}>
          {mobileText.close}
        </button>
      </div>
    </dialog>
  );
}
