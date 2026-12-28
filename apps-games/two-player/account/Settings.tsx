import {
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { useEffect, useReducer, useState } from "preact/hooks";
import { Editor } from "../../two-player-shared/src/online/Options";
import { loadProfile } from "../../two-player-shared/src/online/room";
import { useServices } from "../../two-player-shared/src/shell/services";
import { marker, notify, post, type Sync } from "./sync";
import "./account.css";

type Action = "register" | "signin" | "logout" | "delete";
export function PlayerSettings({ sync }: { sync: Sync | undefined }) {
  const services = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  useEffect(() => sync?.subscribe(() => redraw(null)), [sync]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, ask] = useState(false);
  const supported = window.isSecureContext && typeof PublicKeyCredential !== "undefined";
  const act = async (kind: Action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (kind === "logout") await post("logout");
      else if (kind === "register") {
        const seed = { profile: loadProfile(), favourites: services.favourites.get().slugs };
        const optionsJSON = await post<PublicKeyCredentialCreationOptionsJSON>("begin", { kind });
        const response = await startRegistration({ optionsJSON });
        await post("finish", { kind, response, seed });
      } else {
        const optionsJSON = await post<PublicKeyCredentialRequestOptionsJSON>("begin", {
          kind,
          id: sync?.view.id,
        });
        const response = await startAuthentication({ optionsJSON });
        await post("finish", { kind, response });
      }
      if ((kind === "register" || kind === "signin") && !marker()) throw Error("cookies");
      notify();
      location.reload();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(
        e instanceof Error && (e.name === "NotAllowedError" || e.name === "AbortError")
          ? "Cancelled. Your profile hasn’t changed."
          : code === "429"
            ? "Please wait a minute and try again."
            : code === "cookies"
              ? "Allow cookies and sign in with your new passkey."
              : kind === "logout"
                ? "Couldn’t sign out. Reconnect and try again."
                : "Couldn’t verify your passkey. Check your connection and try again.",
      );
      setBusy(false);
    }
  };
  const button = (action: Action, title: string) => (
    <button type="button" class="duo-button" disabled={busy} onClick={() => void act(action)}>
      {title}
    </button>
  );
  return (
    <section class="player-account settings__list" aria-label="Player account">
      <h2>{sync ? "Your player profile" : "Play across devices"}</h2>
      {sync ? (
        <>
          <p>Signed in as {sync.view.profile.name}</p>
          <Editor key={sync.view.revision} room={undefined} />
          <p>Your profile, favourites and last 12 games sync across devices.</p>
          {sync.view.recent.length > 0 && (
            <details>
              <summary>Recently played</summary>
              {sync.view.recent.map((slug) => {
                const game = services.games.find((g) => g.slug === slug);
                return (
                  game && (
                    <button
                      class="duo-link"
                      type="button"
                      key={slug}
                      onClick={() => services.router.push("card", { slug })}
                    >
                      {game.name}
                    </button>
                  )
                );
              })}
            </details>
          )}
          <div>
            <button
              type="button"
              class="duo-button"
              disabled={busy}
              onClick={() => void sync.send()}
            >
              Refresh
            </button>
            {button("logout", "Sign out")}
          </div>
          {confirm ? (
            <>
              <p>
                Delete your synced profile, favourites and recent games on every device? This can’t
                be undone. Verify with your passkey to continue. Remove the saved passkey separately
                in your password manager.
              </p>
              {button("delete", "Verify and delete")}
              <button type="button" class="duo-link" disabled={busy} onClick={() => ask(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button class="duo-link" type="button" disabled={busy} onClick={() => ask(true)}>
              Delete account
            </button>
          )}
        </>
      ) : marker() ? (
        <>
          <p>Couldn’t load your account. You’re playing as a guest on this device.</p>
          <button class="duo-button" type="button" onClick={() => location.reload()}>
            Retry
          </button>
          {button("logout", "Sign out")}
        </>
      ) : supported ? (
        <>
          <p>
            Create a passkey to copy your profile and favourites and sync your last 12 games. Use
            the same passkey on another device to sign in. Guest data stays on this device.
          </p>
          <Editor room={undefined} />
          <div>
            {button("signin", "Sign in with passkey")}
            {button("register", "Create passkey")}
          </div>
          <p>
            Keep access to your passkey. There’s no password or email recovery.{" "}
            <a href="/privacy/">Privacy</a>
          </p>
        </>
      ) : (
        <p>Passkeys aren’t available in this browser. You can still play as a guest.</p>
      )}
      {busy && <span role="status">Please wait…</span>}
      {(error || sync?.message) && <span role="alert">{error || sync?.message}</span>}
    </section>
  );
}
