import {
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { useEffect, useReducer, useState } from "preact/hooks";
import { fill } from "../../two-player-shared/src/i18n";
import { accountText } from "../../two-player-shared/src/messages/account";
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
  const [error, setError] = useState<keyof typeof accountText.errors | "">("");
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
          ? "cancelled"
          : code === "429"
            ? "wait"
            : code === "cookies"
              ? "cookies"
              : kind === "logout"
                ? "signOut"
                : "verify",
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
    <section class="player-account settings__list" aria-label={accountText.label}>
      <h2>{sync ? accountText.yourProfile : accountText.devices}</h2>
      {sync ? (
        <>
          <p>{fill(accountText.signedIn, { name: sync.view.profile.name })}</p>
          <Editor key={sync.view.revision} room={undefined} />
          <p>{accountText.synced}</p>
          {sync.view.recent.length > 0 && (
            <details>
              <summary>{accountText.recent}</summary>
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
              {accountText.refresh}
            </button>
            {button("logout", accountText.signOut)}
          </div>
          {confirm ? (
            <>
              <p>{accountText.deleteWarning}</p>
              {button("delete", accountText.verifyDelete)}
              <button type="button" class="duo-link" disabled={busy} onClick={() => ask(false)}>
                {accountText.cancel}
              </button>
            </>
          ) : (
            <button class="duo-link" type="button" disabled={busy} onClick={() => ask(true)}>
              {accountText.deleteAccount}
            </button>
          )}
        </>
      ) : marker() ? (
        <>
          <p>{accountText.loadFailed}</p>
          <button class="duo-button" type="button" onClick={() => location.reload()}>
            {accountText.retry}
          </button>
          {button("logout", accountText.signOut)}
        </>
      ) : supported ? (
        <>
          <p>{accountText.create}</p>
          <Editor room={undefined} />
          <div>
            {button("signin", accountText.signIn)}
            {button("register", accountText.createPasskey)}
          </div>
          <p>
            {accountText.keep} <a href="/privacy/">{accountText.privacy}</a>
          </p>
        </>
      ) : (
        <p>{accountText.unsupported}</p>
      )}
      {busy && <span role="status">{accountText.wait}</span>}
      {(error || sync?.message) && (
        <span role="alert">{accountText.errors[error || sync?.message || "sync"]}</span>
      )}
    </section>
  );
}
