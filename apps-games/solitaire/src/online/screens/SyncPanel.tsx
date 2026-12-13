import { Button, Modal } from "@web-games/kit";
import { useEnv } from "../../app/AppContext";
import { VARIANT_NAMES } from "../../copy";
import { ONLINE_COPY, syncLabel } from "../copy";
import { useSignalValue } from "../hooks";

/** Cloud save status, "Sync now" and the choice that settles two differing unfinished games. */
export function SyncPanel() {
  const { online } = useEnv();
  const state = useSignalValue(online.sync.state);
  const working = state.phase === "syncing";
  return (
    <section class="panel" aria-label={ONLINE_COPY.syncTitle} data-testid="sync-panel">
      <h2>{ONLINE_COPY.syncTitle}</h2>
      <p class="muted" role="status" data-testid="sync-status" data-phase={state.phase}>
        {syncLabel(state.phase, state.lastSyncedAt, state.errorCode)}
      </p>
      <Button
        variant="secondary"
        fullWidth
        disabled={working}
        onClick={() => void online.sync.sync("manual")}
      >
        {ONLINE_COPY.syncNow}
      </Button>
      <Modal
        open={state.phase === "conflict"}
        onClose={() => undefined}
        title={ONLINE_COPY.conflictTitle}
        dismissOnBackdrop={false}
      >
        <p>{ONLINE_COPY.conflictBody}</p>
        <p class="muted" data-testid="sync-conflict-variants">
          {state.conflict.map((variant) => VARIANT_NAMES[variant]).join(", ")}
        </p>
        <div class="menu-actions">
          <Button variant="primary" fullWidth onClick={() => void online.sync.resolve("device")}>
            {ONLINE_COPY.keepDevice}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => void online.sync.resolve("cloud")}>
            {ONLINE_COPY.keepCloud}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
