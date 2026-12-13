import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { t } from "../strings";
import { useSyncState } from "./syncRuntime";

/**
 * The line telling what became of a scored Daily result: on the board with its rank, on its way,
 * or waiting for a connection. Nothing for a day without a scored result.
 */
export function useUploadStatus(date: string | null): { key: string; text: string } | null {
  const { online } = useApp();
  const { training } = useSave();
  const sync = useSyncState();
  if (date === null) return null;
  const done = sync.results[date];
  if (done !== undefined) {
    return {
      key: "done",
      text: t("leaderboard.upload.done", { rank: done.rank }),
    };
  }
  if (!training.daily.pendingSubmissions.some((entry) => entry.date === date)) return null;
  if (!online.configured || sync.phase === "offline") {
    return { key: "queued", text: t("leaderboard.upload.queued") };
  }
  if (sync.phase === "error") return { key: "retry", text: t("leaderboard.upload.retry") };
  return { key: "uploading", text: t("leaderboard.upload.uploading") };
}

export function UploadStatus({ date }: { readonly date: string | null }) {
  const status = useUploadStatus(date);
  if (status === null) return null;
  return (
    <li data-upload-status={status.key} aria-live="polite">
      {status.text}
    </li>
  );
}
