import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "preact/hooks";
import { createDefaultAdapter } from "../save";
import { Button } from "../ui";
import { createConsent } from "./consent";
import { type Fields, webStream } from "./stream";

let consent: ReturnType<typeof createConsent> | undefined;

export function configureGamePrivacy(game: string) {
  const id = import.meta.env.VITE_GAME_MEASUREMENT_ID;
  if (
    !id ||
    !/^G-[A-Z0-9]{6,20}$/.test(id) ||
    import.meta.env.VITE_GAME_SLUG !== game ||
    Capacitor.isNativePlatform()
  )
    return;
  if (consent) return;
  consent = createConsent(game, createDefaultAdapter(), webStream(id));
  window.addEventListener("storage", consent.onStorage);
}

export function recordGameEvent(name: string, fields: Fields = {}) {
  consent?.record(name, fields);
}

export function GamePrivacy({ game }: { game: string }) {
  const store = consent;
  const [state, setState] = useState(store?.snapshot());
  useEffect(() => {
    if (!store) return;
    const update = () => setState(store.snapshot());
    update();
    return store.subscribe(update);
  }, [store]);
  if (!store || !state || store.game !== game) return null;
  return (
    <section
      aria-label="Gameplay statistics"
      style={{ display: "grid", gap: "10px", padding: "12px 0", lineHeight: 1.45 }}
    >
      <strong>Share gameplay statistics?</strong>
      <span>
        Allow Google Analytics for Firebase to collect game progress, interactions and browser
        identifiers to help improve this game. You can turn sharing off here anytime.
      </span>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <Button variant="secondary" disabled={state.busy} onClick={() => void store.choose(true)}>
          Allow
        </Button>
        <Button variant="secondary" disabled={state.busy} onClick={() => void store.choose(false)}>
          {state.allowed ? "Turn off" : "No thanks"}
        </Button>
      </div>
      <span role="status">
        {state.failed
          ? "Sharing is off for now. Could not save your choice. Try again."
          : state.allowed
            ? "Sharing is on"
            : "Sharing is off"}
      </span>
    </section>
  );
}
declare global {
  interface ImportMetaEnv {
    readonly VITE_GAME_MEASUREMENT_ID?: string;
    readonly VITE_GAME_SLUG?: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}
