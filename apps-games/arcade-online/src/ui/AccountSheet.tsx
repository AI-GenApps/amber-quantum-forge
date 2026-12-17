import type { SocialProvider } from "@web-games/arcade-contract";
import { Button, Sheet, Toggle } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { orderProviders } from "../account-logins";
import type { AccountState } from "../account-types";
import type { ArcadeOnline } from "../online";
import { onlineStrings as s } from "../strings";
import { useSignalValue } from "./hooks";
import { ProviderButtons } from "./ProviderButtons";
import { providerAvailable } from "./platform";
import { injectOnlineStyles } from "./styles";

const providerName = (provider: SocialProvider): string =>
  s.t(provider === "apple" ? "account.provider.apple" : "account.provider.google");

/** Progress and the small error-code line. */
function Message({
  online,
  state,
}: {
  readonly online: ArcadeOnline;
  readonly state: AccountState;
}) {
  if (state.phase === "working") {
    return (
      <p class="ao-muted" role="status" data-account-working={state.action}>
        {s.t("account.working")}
      </p>
    );
  }
  if (state.phase !== "failed") return null;
  return (
    <div class="ao-stack" data-account-error="true">
      <p class="ao-error" role="alert">
        {s.t("account.failed")}
      </p>
      {state.errorCode === null ? null : (
        <p class="ao-muted" data-account-error-code={state.errorCode}>
          {state.errorCode}
        </p>
      )}
      <Button variant="ghost" size="small" onClick={() => online.account.dismissError()}>
        {s.t("account.dismiss")}
      </Button>
    </div>
  );
}

/** The credential has a saved profile: switch to it or stay a guest. */
function Conflict({
  online,
  state,
}: {
  readonly online: ArcadeOnline;
  readonly state: AccountState;
}) {
  return (
    <div class="ao-stack" data-account-conflict={state.provider ?? "apple"}>
      <p class="ao-subtitle">{s.t("account.conflict.title")}</p>
      <p class="ao-body">{s.t("account.conflictBody")}</p>
      <div class="ao-actions">
        <Button variant="secondary" onClick={() => online.account.keepGuest()}>
          {s.t("account.keepGuest")}
        </Button>
        <Button variant="primary" onClick={() => void online.account.switchToSaved()}>
          {s.t("account.switch")}
        </Button>
      </div>
    </div>
  );
}

/** The login to add belongs to another profile: say so, nothing is merged or switched. */
function Taken({ online, state }: { readonly online: ArcadeOnline; readonly state: AccountState }) {
  return (
    <div class="ao-stack" data-account-taken={state.provider ?? "apple"}>
      <p class="ao-subtitle">{s.t("account.taken.title")}</p>
      <p class="ao-body">{s.t("account.takenBody")}</p>
      <div class="ao-actions">
        <Button variant="primary" onClick={() => online.account.dismissTaken()}>
          {s.t("account.ok")}
        </Button>
      </div>
    </div>
  );
}

/** After sign out or deletion: nothing is uploaded until the player turns the cloud save on again. */
function CloudOff({
  online,
  disabled,
}: {
  readonly online: ArcadeOnline;
  readonly disabled: boolean;
}) {
  return (
    <div class="ao-stack" data-account-kind="off">
      <p class="ao-subtitle" data-account-off="true">
        {s.t("account.off")}
      </p>
      <p class="ao-muted">{s.t("account.turnOnBody")}</p>
      <Button
        variant="primary"
        fullWidth
        disabled={disabled}
        onClick={() => void online.account.startFresh()}
      >
        {s.t("account.turnOn")}
      </Button>
      {online.account.canSignIn ? <Restore online={online} disabled={disabled} /> : null}
    </div>
  );
}

/** Fresh install: a small link that reveals the buttons; signing in switches to the saved profile. */
function Restore({
  online,
  disabled,
}: {
  readonly online: ArcadeOnline;
  readonly disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div class="ao-stack" data-account-restore="true">
      <Button variant="ghost" size="small" onClick={() => setOpen(!open)}>
        {s.t("account.restore")}
      </Button>
      {open ? (
        <>
          <p class="ao-muted">{s.t("account.restoreBody")}</p>
          <ProviderButtons disabled={disabled} onPick={(p) => void online.account.signIn(p)} />
        </>
      ) : null}
    </div>
  );
}

/** The email of each login once when both match, else each with its provider. */
function Emails({ state }: { readonly state: AccountState }) {
  const distinct = new Set(state.emails.map(({ email }) => email.toLowerCase()));
  const rows =
    distinct.size <= 1
      ? state.emails.slice(0, 1).map(({ email }) => ({ email, label: s.t("account.email") }))
      : state.emails.map(({ provider, email }) => ({
          email,
          label: s.t("account.emailOf", { provider: providerName(provider) }),
        }));
  return (
    <>
      {rows.map(({ email, label }) => (
        <div key={email} data-account-email={email}>
          <p class="ao-muted">{label}</p>
          <p class="ao-body">{email}</p>
        </div>
      ))}
    </>
  );
}

function SavedProfile({
  online,
  state,
}: {
  readonly online: ArcadeOnline;
  readonly state: AccountState;
}) {
  const working = state.phase === "working";
  const linked = orderProviders(state.providers, state.kind);
  const missing: readonly SocialProvider[] = (["apple", "google"] as const).filter(
    (provider) => !linked.includes(provider) && providerAvailable(provider),
  );
  return (
    <>
      <div class="ao-row" data-account-kind={state.kind ?? ""}>
        <p class="ao-body" data-account-saved-with={linked.join(",")}>
          {s.t("account.savedWith", { providers: linked.map(providerName).join(" + ") })}
        </p>
        <Button
          variant="ghost"
          size="small"
          disabled={working}
          onClick={() => void online.account.signOut()}
        >
          {s.t("account.signOut")}
        </Button>
      </div>
      <Emails state={state} />
      {missing.length > 0 && online.account.canSignIn ? (
        <ProviderButtons
          add
          only={missing}
          disabled={working}
          onPick={(p) => void online.account.addLogin(p)}
        />
      ) : null}
    </>
  );
}

/** Two confirmations, then the deletion; the offline progress is only erased when the player ticks it. */
function DeleteFlow({
  online,
  disabled,
}: {
  readonly online: ArcadeOnline;
  readonly disabled: boolean;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [wipe, setWipe] = useState(false);
  if (step === 0) {
    return (
      <Button variant="danger" fullWidth disabled={disabled} onClick={() => setStep(1)}>
        {s.t("account.delete")}
      </Button>
    );
  }
  const cancel = () => {
    setStep(0);
    setWipe(false);
  };
  return (
    <div class="ao-stack" data-account-delete-step={step}>
      <p class="ao-subtitle">
        {s.t(step === 1 ? "account.deleteTitle" : "account.deleteFinalTitle")}
      </p>
      <p class="ao-body">{s.t(step === 1 ? "account.deleteBody" : "account.deleteFinalBody")}</p>
      {step === 1 ? (
        <Toggle label={s.t("account.deleteWipe")} checked={wipe} onChange={setWipe} />
      ) : null}
      <div class="ao-actions">
        <Button variant="secondary" onClick={cancel}>
          {s.t("account.cancel")}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            if (step === 1) {
              setStep(2);
              return;
            }
            const wipeLocal = wipe;
            cancel();
            void online.account.deleteAccount({ wipeLocal });
          }}
        >
          {s.t(step === 1 ? "account.deleteNext" : "account.deleteConfirm")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Account sheet of one game: guests are asked to save the profile with Apple or Google, saved
 * profiles show their logins, can add the other one, sign out or delete the account. Renders
 * nothing when online features are not configured.
 */
export function AccountSheet({
  online,
  open,
  onClose,
}: {
  readonly online: ArcadeOnline;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const state = useSignalValue(online.account.state);
  useEffect(() => {
    injectOnlineStyles();
  }, []);
  if (!online.configured) return null;
  const working = state.phase === "working";
  const { kind } = state;
  const showDelete = kind !== null && state.phase !== "conflict" && state.phase !== "taken";

  let body: ComponentChildren;
  if (state.phase === "conflict") body = <Conflict online={online} state={state} />;
  else if (state.phase === "taken") body = <Taken online={online} state={state} />;
  else if (kind === null && state.paused) body = <CloudOff online={online} disabled={working} />;
  else if (kind === null) {
    body = (
      <p class="ao-muted" data-account-kind="none">
        {s.t("account.guest")}
      </p>
    );
  } else if (kind === "guest") {
    body = online.account.canSignIn ? (
      <div class="ao-stack" data-account-kind="guest">
        <p class="ao-subtitle">{s.t("account.saveTitle")}</p>
        <p class="ao-muted">{s.t("account.saveBody")}</p>
        <ProviderButtons disabled={working} onPick={(p) => void online.account.save(p)} />
        <Restore online={online} disabled={working} />
      </div>
    ) : (
      <p class="ao-muted" data-account-kind="guest">
        {s.t("account.guest")}
      </p>
    );
  } else body = <SavedProfile online={online} state={state} />;

  return (
    <Sheet open={open} onClose={onClose} title={s.t("account.title")}>
      <div class="ao-stack" data-account-sheet="true">
        {body}
        <Message online={online} state={state} />
        {showDelete ? <DeleteFlow online={online} disabled={working} /> : null}
        <Button variant="ghost" onClick={onClose}>
          {s.t("account.close")}
        </Button>
      </div>
    </Sheet>
  );
}
