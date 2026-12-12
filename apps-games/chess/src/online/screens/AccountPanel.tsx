import { Button, Card } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import { ConfirmSheet } from "../../game/GameSheets";
import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import type { SocialProvider } from "../account";
import { UsernameSheet } from "./UsernameSheet";

const GOOGLE_PATHS: ReadonlyArray<readonly [string, string]> = [
  [
    "#4285F4",
    "M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z",
  ],
  [
    "#34A853",
    "M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.3441 0-4.3282-1.5831-5.0359-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z",
  ],
  [
    "#FBBC05",
    "M3.9641 10.71c-.18-.54-.2823-1.1168-.2823-1.71s.1023-1.17.2823-1.71V4.9582H.9574C.3477 6.1731 0 7.5477 0 9s.3477 2.8268.9574 4.0418L3.9641 10.71z",
  ],
  [
    "#EA4335",
    "M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4636.8918 11.4264 0 9 0 5.4818 0 2.4382 2.0168.9574 4.9582L3.9641 7.29C4.6718 5.1627 6.6559 3.5795 9 3.5795z",
  ],
];

const APPLE_PATH =
  "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";

/** Buttons that follow Apple's (black, Apple logo) and Google's (white, four colour G) guidelines. */
function ProviderButtons({
  disabled,
  onPick,
}: {
  readonly disabled: boolean;
  readonly onPick: (provider: SocialProvider) => void;
}) {
  return (
    <div class="ch-stack ch-social-stack">
      <button
        type="button"
        class="ch-social ch-social-apple"
        data-account-provider="apple"
        disabled={disabled}
        onClick={() => onPick("apple")}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d={APPLE_PATH} />
        </svg>
        <span>{t("account.apple")}</span>
      </button>
      <button
        type="button"
        class="ch-social ch-social-google"
        data-account-provider="google"
        disabled={disabled}
        onClick={() => onPick("google")}
      >
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
          {GOOGLE_PATHS.map(([fill, d]) => (
            <path key={fill} fill={fill} d={d} />
          ))}
        </svg>
        <span>{t("account.google")}</span>
      </button>
    </div>
  );
}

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

/** Settings: the username with its edit sheet, and the email of the saved account if there is one. */
function ProfileDetails() {
  const { online } = useApp();
  const state = useSignalValue(online.account.state);
  const [editing, setEditing] = useState(false);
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
      {state.email === null ? null : (
        <div data-account-email={state.email}>
          <p class="ch-muted">{t("account.email")}</p>
          <p class="ch-body ch-lobby-name">{state.email}</p>
        </div>
      )}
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
      <div class="ch-lobby-profile" data-account-kind={kind}>
        <p class="ch-body">
          {kind === "other"
            ? t("account.savedOther")
            : t("account.savedWith", {
                provider: t(
                  kind === "apple" ? "account.provider.apple" : "account.provider.google",
                ),
              })}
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
