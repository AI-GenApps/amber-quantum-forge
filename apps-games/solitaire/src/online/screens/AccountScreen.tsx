import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useEnv } from "../../app/AppContext";
import { ScreenHeader } from "../../components/ScreenHeader";
import { orderProviders, type SocialProvider } from "../account";
import { ONLINE_COPY, savedWithLabel } from "../copy";
import { checkDisplayName, NAME_PROBLEMS } from "../displayName";
import { useSignalValue } from "../hooks";
import { AccountMessage, ConflictModal, DeleteAccount, TakenModal } from "./AccountParts";
import { ProviderButtons } from "./ProviderButtons";
import { SyncPanel } from "./SyncPanel";

function NameEditor() {
  const { online } = useEnv();
  const account = useSignalValue(online.account.state);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (): Promise<void> => {
    const verdict = checkDisplayName(draft);
    if (verdict !== "ok") {
      setProblem(NAME_PROBLEMS[verdict] ?? null);
      return;
    }
    setSaving(true);
    try {
      await online.setDisplayName(draft);
      setEditing(false);
      setProblem(null);
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      setProblem(
        code === "solitaire_invalid_display_name"
          ? "That name is not allowed."
          : "Could not save the name. Try again when you are online.",
      );
    } finally {
      setSaving(false);
    }
  };
  if (!editing) {
    return (
      <div class="name-row">
        <div>
          <p class="muted">{ONLINE_COPY.displayName}</p>
          <p data-testid="display-name">{account.displayName ?? "-"}</p>
        </div>
        <Button
          variant="ghost"
          size="small"
          onClick={() => {
            setDraft(account.displayName ?? "");
            setEditing(true);
          }}
        >
          {ONLINE_COPY.changeName}
        </Button>
      </div>
    );
  }
  return (
    <form
      class="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label class="field">
        <span>{ONLINE_COPY.displayName}</span>
        <input
          data-testid="name-input"
          value={draft}
          maxLength={20}
          onInput={(event) => setDraft((event.currentTarget as HTMLInputElement).value)}
        />
      </label>
      {problem ? (
        <p class="error-text" role="alert" data-testid="name-problem">
          {problem}
        </p>
      ) : null}
      <div class="menu-actions">
        <Button variant="primary" type="submit" disabled={saving}>
          {ONLINE_COPY.saveName}
        </Button>
        <Button variant="ghost" disabled={saving} onClick={() => setEditing(false)}>
          {ONLINE_COPY.cancel}
        </Button>
      </div>
    </form>
  );
}

function Off() {
  const { online } = useEnv();
  const state = useSignalValue(online.account.state);
  const working = state.phase === "working";
  const [restore, setRestore] = useState(false);
  return (
    <section class="panel" aria-label={ONLINE_COPY.introTitle}>
      <h2>{ONLINE_COPY.introTitle}</h2>
      <p>{ONLINE_COPY.introBody}</p>
      <p class="muted">
        <strong>{ONLINE_COPY.sendsTitle}.</strong> {ONLINE_COPY.sendsBody}
      </p>
      <Button
        variant="primary"
        fullWidth
        disabled={working}
        onClick={() => void online.account.enable()}
        class="enable-online"
      >
        {ONLINE_COPY.enable}
      </Button>
      {online.account.canSignIn ? (
        <>
          <Button variant="ghost" size="small" onClick={() => setRestore(!restore)}>
            {ONLINE_COPY.restore}
          </Button>
          {restore ? (
            <>
              <p class="muted">{ONLINE_COPY.restoreBody}</p>
              <ProviderButtons
                disabled={working}
                onPick={(provider) => void online.account.signIn(provider)}
              />
            </>
          ) : null}
        </>
      ) : null}
      <AccountMessage />
    </section>
  );
}

function Signed() {
  const env = useEnv();
  const { online } = env;
  const state = useSignalValue(online.account.state);
  const working = state.phase === "working";
  const { kind } = state;
  const linked = orderProviders(
    kind === "apple" || kind === "google" ? [...state.providers, kind] : state.providers,
    kind,
  );
  const missing: readonly SocialProvider[] =
    kind === "apple" || kind === "google"
      ? (["apple", "google"] as const).filter((provider) => !linked.includes(provider))
      : [];
  return (
    <>
      <section class="panel" aria-label="Account" data-testid="account-panel" data-kind={kind}>
        <h2>Your account</h2>
        <NameEditor />
        {kind === "guest" ? (
          <>
            <p class="muted" data-testid="account-guest">
              {ONLINE_COPY.guest}
            </p>
            {online.account.canSignIn ? (
              <ProviderButtons
                disabled={working}
                onPick={(provider) => void online.account.save(provider)}
              />
            ) : null}
          </>
        ) : (
          <>
            <div class="name-row">
              <p data-testid="account-saved-with">{savedWithLabel(kind, linked)}</p>
              <Button
                variant="ghost"
                size="small"
                disabled={working}
                onClick={() => void online.account.signOut()}
              >
                {ONLINE_COPY.signOut}
              </Button>
            </div>
            <p class="muted">{ONLINE_COPY.signedOutNote}</p>
            {missing.length > 0 && online.account.canSignIn ? (
              <ProviderButtons
                add
                only={missing}
                disabled={working}
                onPick={(provider) => void online.account.addLogin(provider)}
              />
            ) : null}
          </>
        )}
        <AccountMessage />
      </section>
      <SyncPanel />
      <section class="panel" aria-label="Leaderboards">
        <h2>Daily leaderboards</h2>
        <Button variant="secondary" fullWidth onClick={() => env.router.push("leaderboard")}>
          Open the leaderboards
        </Button>
      </section>
      <section class="panel" aria-label="Delete account">
        <h2>Delete account</h2>
        <DeleteAccount disabled={working} />
      </section>
      <ConflictModal />
      <TakenModal />
    </>
  );
}

export function AccountScreen() {
  const { online } = useEnv();
  const state = useSignalValue(online.account.state);
  return (
    <Screen name="account" class="page">
      <ScreenHeader title="Online account" />
      <div class="page-body">
        {!online.configured ? (
          <section class="panel" data-testid="online-unavailable">
            <p>{ONLINE_COPY.unavailable}</p>
          </section>
        ) : state.kind === null ? (
          <Off />
        ) : (
          <Signed />
        )}
      </div>
    </Screen>
  );
}
