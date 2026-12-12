import { Button, Card } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import { ConfirmSheet } from "../../game/GameSheets";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { orderProviders, type SocialProvider } from "../account";
import { ProviderButtons } from "./ProviderButtons";
import { savedWithLabel } from "./savedWith";
import { UsernameSheet } from "./UsernameSheet";

/** Fresh install: a small link that reveals the buttons; signing in switches to the saved profile. */
export function RestoreProfile() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const [open, setOpen] = useState(false);
  if (!online.account.canSignIn) return null;
  const working = state.phase === "working";
  return (
    <div class="ch-restore" data-account-restore="true">
      <Button variant="ghost" size="small" onClick={() => setOpen(!open)}>
        {t("account.restore")}
      </Button>
      {open ? (
        <>
          <p class="ch-muted">{t("account.restoreBody")}</p>
          <ProviderButtons disabled={working} onPick={(p) => void online.account.signIn(p)} />
        </>
      ) : null}
      <AccountMessage />
    </div>
  );
}

/** Progress and the small error-code line, shared by the lobby and Settings. */
function AccountMessage() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  if (state.phase === "working") {
    return (
      <p class="ch-muted" role="status" data-account-working={state.action}>
        {t("account.working")}
      </p>
    );
  }
  if (state.phase !== "failed") return null;
  return (
    <div data-account-error="true">
      <p class="ch-error" role="alert">
        {t("account.failed")}
      </p>
      {state.errorCode === null ? null : (
        <p class="ch-muted" data-account-error-code={state.errorCode}>
          {state.errorCode}
        </p>
      )}
      <Button variant="ghost" size="small" onClick={() => online.account.dismissError()}>
        {t("account.dismiss")}
      </Button>
    </div>
  );
}

function ConflictSheet() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const provider = state.provider ?? "apple";
  return (
    <AppSheet
      open={state.phase === "conflict"}
      onClose={() => online.account.keepGuest()}
      title={t(provider === "apple" ? "account.conflict.apple" : "account.conflict.google")}
      variant="modal"
      dismissOnBackdrop={false}
    >
      <p class="ch-body">{t("account.conflictBody")}</p>
      <div class="ch-actions">
        <Button variant="secondary" onClick={() => online.account.keepGuest()}>
          {t("account.keepGuest")}
        </Button>
        <Button variant="primary" onClick={() => void online.account.switchToSaved()}>
          {t("account.switch")}
        </Button>
      </div>
    </AppSheet>
  );
}

/** The login to add already has its own profile: say so, offer only OK. Nothing is merged or switched. */
function TakenSheet() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const provider = state.provider ?? "apple";
  return (
    <AppSheet
      open={state.phase === "taken"}
      onClose={() => online.account.dismissTaken()}
      title={t(provider === "apple" ? "account.takenApple" : "account.takenGoogle")}
      variant="modal"
      dismissOnBackdrop={false}
    >
      <p class="ch-body" data-account-taken={provider}>
        {t("account.takenBody")}
      </p>
      <div class="ch-actions">
        <Button variant="primary" onClick={() => online.account.dismissTaken()}>
          {t("account.ok")}
        </Button>
      </div>
    </AppSheet>
  );
}

/** Settings: the username with its edit sheet, and the email of the saved account if there is one. */
function ProfileDetails() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const [editing, setEditing] = useState(false);
  // One login or the same address for both: the address once. Different ones: each with its provider.
  const distinct = new Set(state.emails.map(({ email }) => email.toLowerCase()));
  const emailRows =
    distinct.size <= 1
      ? state.emails.slice(0, 1).map(({ email }) => ({ email, label: t("account.email") }))
      : state.emails.map(({ provider, email }) => ({
          email,
          label: t("account.emailOf", {
            provider: t(
              provider === "apple" ? "account.provider.apple" : "account.provider.google",
            ),
          }),
        }));
  return (
    <>
      <div class="ch-lobby-profile" data-account-username={state.username ?? ""}>
        <div>
          <p class="ch-muted">{t("account.username")}</p>
          {state.username === null ? null : <p class="ch-body ch-lobby-name">{state.username}</p>}
        </div>
        <Button
          variant="ghost"
          size="small"
          disabled={state.phase === "working"}
          onClick={() => setEditing(true)}
        >
          {t("account.usernameChange")}
        </Button>
      </div>
      {emailRows.map(({ email, label }) => (
        <div key={email} data-account-email={email}>
          <p class="ch-muted">{label}</p>
          <p class="ch-body ch-lobby-name">{email}</p>
        </div>
      ))}
      <UsernameSheet
        open={editing}
        initial={state.username ?? ""}
        kind={state.kind}
        onSave={async (username) => {
          await online.setNickname(username);
          setEditing(false);
        }}
        onClose={() => setEditing(false)}
      />
    </>
  );
}

/**
 * The profile card: guests are asked to save it with Apple or Google, saved profiles say where and
 * can sign out. Settings adds the deletion of the online profile.
 */
export function AccountPanel({ variant }: { readonly variant: "lobby" | "settings" }) {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  if (!online.configured) return null;
  const { kind } = state;
  const working = state.phase === "working";
  const settings = variant === "settings";
  const linked = orderProviders(
    kind === "apple" || kind === "google" ? [...state.providers, kind] : state.providers,
    kind,
  );
  // Only an Apple or Google profile can add the other login; the profile of another kind has no such pair.
  const missing: readonly SocialProvider[] =
    kind === "apple" || kind === "google"
      ? (["apple", "google"] as const).filter((provider) => !linked.includes(provider))
      : [];
  const body =
    kind === null ? (
      settings ? (
        <p class="ch-muted" data-account-kind="none">
          {t("account.none")}
        </p>
      ) : null
    ) : kind === "guest" ? (
      online.account.canSignIn ? (
        <>
          <p class="ch-subtitle">{t("account.saveTitle")}</p>
          <p class="ch-muted">{t("account.saveBody")}</p>
          <ProviderButtons disabled={working} onPick={(p) => void online.account.save(p)} />
        </>
      ) : (
        <p class="ch-muted" data-account-kind="guest">
          {t("account.guest")}
        </p>
      )
    ) : (
      <>
        <div class="ch-lobby-profile" data-account-kind={kind}>
          <p class="ch-body" data-account-saved-with={linked.join(",")}>
            {savedWithLabel(kind, state.providers)}
          </p>
          <Button
            variant="ghost"
            size="small"
            disabled={working}
            onClick={() => void online.account.signOut()}
          >
            {t("account.signOut")}
          </Button>
        </div>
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
  if (body === null && !settings) return null;
  return (
    <>
      <Card tone="raised">
        <div class="ch-stack" data-account-panel={variant}>
          {settings && kind !== null ? <ProfileDetails /> : null}
          {body}
          <AccountMessage />
          {settings && kind !== null ? (
            <Button variant="danger" fullWidth disabled={working} onClick={() => setDeleteStep(1)}>
              {t("account.delete")}
            </Button>
          ) : null}
        </div>
      </Card>
      <ConflictSheet />
      <TakenSheet />
      <ConfirmSheet
        open={deleteStep === 1}
        title={t("account.deleteTitle")}
        body={t("account.deleteBody")}
        confirmLabel={t("account.deleteNext")}
        danger
        onConfirm={() => setDeleteStep(2)}
        onCancel={() => setDeleteStep(0)}
      />
      <ConfirmSheet
        open={deleteStep === 2}
        title={t("account.deleteFinalTitle")}
        body={t("account.deleteFinalBody")}
        confirmLabel={t("account.deleteConfirm")}
        danger
        onConfirm={() => {
          setDeleteStep(0);
          void online.account.deleteAccount();
        }}
        onCancel={() => setDeleteStep(0)}
      />
    </>
  );
}
