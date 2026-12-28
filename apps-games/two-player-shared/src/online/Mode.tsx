import { lazy, Suspense } from "preact/compat";
import { useRef, useState } from "preact/hooks";
import type { Lobby } from "./lobby";
import "./room.css";

const Options = lazy(() => import("./Options").then(({ Options }) => ({ default: Options })));
export function Mode({ room, leave }: { room?: Lobby; leave?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  if (!import.meta.env.VITE_DUO_GAMES) return null;
  return (
    <>
      <button
        type="button"
        class="phone-mode"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {room ? "2 players" : "One Phone"} <span aria-hidden="true">⌄</span>
      </button>
      <dialog
        class="phone-sheet"
        aria-label="How to play together"
        ref={ref}
        onClose={() => setOpen(false)}
      >
        {open && (
          <Suspense fallback={<p>Opening…</p>}>
            <Options room={room} leave={leave} close={() => ref.current?.close()} />
          </Suspense>
        )}
      </dialog>
    </>
  );
}
