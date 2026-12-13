import { Button, Modal } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useEnv } from "../../app/AppContext";
import { ONLINE_COPY } from "../copy";
import { useSignalValue } from "../hooks";

/** Progress and the small error line shared by the account screen. */
export function AccountMessage() {
  const { online } = useEnv();
  const state = useSignalValue(online.account.state);
  if (state.phase === "working") {
    return (
      <p class="muted" role="status" data-testid="account-working">
        {ONLINE_COPY.working}
      </p>
    );
  }
  if (state.phase !== "failed") return null;
  return (
    <div data-testid="account-error">
      <p class="error-text" role="alert">
        {ONLINE_COPY.failed}
      </p>
      {state.errorCode === null ? null : (
        <p class="muted" data-testid="account-error-code">
          {state.errorCode}
        </p>
      )}
      <Button variant="ghost" size="small" onClick={() => online.account.dismissError()}>
        {ONLINE_COPY.dismiss}
      </Button>
    </div>
  );
}

/** The credential already has an account: switch to it or stay a guest. */
export function ConflictModal() {
  const { online } = useEnv();
  const state = useSignalValue(online.account.state);
  return (
    <Modal
      open={state.phase === "conflict"}
      onClose={() => online.account.keepGuest()}
      title={ONLINE_COPY.switchTitle}
      dismissOnBackdrop={false}
    >
      <p>{ONLINE_COPY.switchBody}</p>
      <div class="menu-actions">
        <Button variant="primary" fullWidth onClick={() => void online.account.switchToSaved()}>
          {ONLINE_COPY.switchTo}
        </Button>
        <Button variant="ghost" fullWidth onClick={() => online.account.keepGuest()}>
          {ONLINE_COPY.keepGuest}
        </Button>
      </div>
    </Modal>
  );
}

/** The login to add belongs to another account; nothing is merged or switched. */
export function TakenModal() {
  const { online } = useEnv();
  const state = useSignalValue(online.account.state);
  return (
    <Modal
      open={state.phase === "taken"}
      onClose={() => online.account.dismissTaken()}
      title={ONLINE_COPY.takenTitle}
      dismissOnBackdrop={false}
    >
      <p data-testid="account-taken">{ONLINE_COPY.takenBody}</p>
      <div class="menu-actions">
        <Button variant="primary" fullWidth onClick={() => online.account.dismissTaken()}>
          {ONLINE_COPY.ok}
        </Button>
      </div>
    </Modal>
  );
}

/** Two steps, then the server data goes; the device keeps its games unless the player also wipes them. */
export function DeleteAccount({ disabled }: { readonly disabled: boolean }) {
  const env = useEnv();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [wipe, setWipe] = useState(false);
  const close = (): void => {
    setStep(0);
    setWipe(false);
  };
  const confirm = (): void => {
    const erase = wipe;
    close();
    void env.online.account.deleteAccount().then(() => {
      if (erase && env.online.account.state.get().kind === null) void env.profile.reset();
    });
  };
  return (
    <>
      <Button variant="danger" fullWidth disabled={disabled} onClick={() => setStep(1)}>
        {ONLINE_COPY.deleteButton}
      </Button>
      <Modal open={step === 1} onClose={close} title={ONLINE_COPY.deleteTitle}>
        <p>{ONLINE_COPY.deleteBody}</p>
        <label class="check-row">
          <input
            type="checkbox"
            data-testid="delete-wipe"
            checked={wipe}
            onChange={(event) => setWipe((event.currentTarget as HTMLInputElement).checked)}
          />
          <span>{ONLINE_COPY.deleteWipe}</span>
        </label>
        <div class="menu-actions">
          <Button variant="danger" fullWidth onClick={() => setStep(2)}>
            {ONLINE_COPY.deleteNext}
          </Button>
          <Button variant="ghost" fullWidth onClick={close}>
            {ONLINE_COPY.cancel}
          </Button>
        </div>
      </Modal>
      <Modal open={step === 2} onClose={close} title={ONLINE_COPY.deleteFinalTitle}>
        <p>{ONLINE_COPY.deleteFinalBody}</p>
        <div class="menu-actions">
          <Button variant="danger" fullWidth onClick={confirm}>
            {ONLINE_COPY.deleteConfirm}
          </Button>
          <Button variant="ghost" fullWidth onClick={close}>
            {ONLINE_COPY.cancel}
          </Button>
        </div>
      </Modal>
    </>
  );
}
