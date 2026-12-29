import { Capacitor } from "@capacitor/core";
import { useLayoutEffect, useRef } from "preact/hooks";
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
            Update
          </a>
        )}
        {url && (
          <a class="duo-button" href={url}>
            Open in browser
          </a>
        )}
        <button type="button" class="duo-link" onClick={close}>
          Close
        </button>
      </div>
    </dialog>
  );
}
