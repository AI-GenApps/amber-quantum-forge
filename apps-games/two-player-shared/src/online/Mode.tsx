import { Suspense } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import { lazy } from "../i18n/lazy";
import { StatusView } from "../shell/StatusView";
import type { Lobby } from "./lobby";
import { modeText } from "./messages/mode";
import "./room.css";

const loadOptions = () => import("./Options");
const Options = lazy(() => loadOptions().then(({ Options }) => ({ default: Options })));
export function Mode({ room, leave }: { room?: Lobby; leave?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!import.meta.env.VITE_DUO_GAMES) return;
    const warm = () => void loadOptions();
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(warm, 600);
    return () => globalThis.clearTimeout(id);
  }, []);
  if (!import.meta.env.VITE_DUO_GAMES) return null;
  return (
    <>
      <button
        type="button"
        class="phone-mode"
        aria-haspopup="dialog"
        onPointerDown={() => void loadOptions()}
        onFocus={() => void loadOptions()}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {room ? modeText.twoPlayers : modeText.onePhone} <span aria-hidden="true">⌄</span>
      </button>
      <dialog
        class="phone-sheet"
        aria-label={modeText.together}
        ref={ref}
        onClose={() => setOpen(false)}
      >
        {open && (
          <Suspense fallback={<StatusView inline label={modeText.opening} />}>
            <Options room={room} leave={leave} close={() => ref.current?.close()} />
          </Suspense>
        )}
      </dialog>
    </>
  );
}
