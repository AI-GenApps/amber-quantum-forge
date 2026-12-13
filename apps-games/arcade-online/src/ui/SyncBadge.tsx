import { Button, Sheet } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import type { ArcadeOnline } from "../online";
import { onlineStrings as s } from "../strings";
import type { SyncStatus } from "../sync";
import { useSignalValue } from "./hooks";
import { injectOnlineStyles } from "./styles";

const LABELS = {
  idle: "sync.idle",
  syncing: "sync.syncing",
  synced: "sync.synced",
  offline: "sync.offline",
  conflict: "sync.conflict",
  error: "sync.error",
} as const satisfies Record<
  Exclude<SyncStatus, "unavailable">,
  "sync.idle" | "sync.syncing" | "sync.synced" | "sync.offline" | "sync.conflict" | "sync.error"
>;

/**
 * A small chip with the state of the cloud save. Tapping it syncs again (or opens the choice when
 * two saves differ). Renders nothing when online features are not configured.
 */
export function SyncBadge({ online }: { readonly online: ArcadeOnline }) {
  const sync = useSignalValue(online.sync.state);
  const [deferred, setDeferred] = useState(false);
  useEffect(() => {
    injectOnlineStyles();
  }, []);
  // A new conflict asks again, even after "Decide later" on an earlier one.
  useEffect(() => {
    if (sync.status !== "conflict") setDeferred(false);
  }, [sync.status]);
  if (!online.configured || sync.status === "unavailable") return null;
  const busy = sync.status === "syncing";
  const choosing = sync.status === "conflict" && !deferred;
  const { conflict } = sync;
  return (
    <>
      <button
        type="button"
        class="ao-badge"
        data-sync-badge={sync.status}
        data-status={sync.status}
        disabled={busy}
        onClick={() => {
          if (sync.status === "conflict") setDeferred(false);
          else void online.sync.run();
        }}
      >
        <span class="ao-badge-dot" aria-hidden="true" />
        <span role="status">{s.t(LABELS[sync.status])}</span>
      </button>
      <Sheet
        open={choosing}
        onClose={() => setDeferred(true)}
        title={s.t("sync.conflictTitle")}
        variant="modal"
        dismissOnBackdrop={false}
      >
        <div class="ao-stack" data-sync-conflict="true">
          <p class="ao-body">{s.t("sync.conflictBody")}</p>
          {conflict?.localSummary ? (
            <p class="ao-muted">{s.t("sync.thisDevice", { summary: conflict.localSummary })}</p>
          ) : null}
          {conflict?.serverSummary ? (
            <p class="ao-muted">{s.t("sync.cloud", { summary: conflict.serverSummary })}</p>
          ) : null}
          <div class="ao-actions">
            <Button variant="ghost" onClick={() => setDeferred(true)}>
              {s.t("sync.later")}
            </Button>
            <Button variant="secondary" onClick={() => void online.sync.resolveConflict("local")}>
              {s.t("sync.keepLocal")}
            </Button>
            <Button variant="primary" onClick={() => void online.sync.resolveConflict("server")}>
              {s.t("sync.useCloud")}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
