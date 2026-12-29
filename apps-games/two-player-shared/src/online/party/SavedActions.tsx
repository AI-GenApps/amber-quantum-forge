import { departure } from "./roomNotices";
import type { Session } from "./session";
export function SavedActions({ session: s, back }: { session: Session; back: () => void }) {
  const exit = async (deleting: boolean) => {
    if (!deleting) await s.savedRoom?.prepareLeave();
    if (!s.signalled) return;
    if (
      !s.savedRoom ||
      !confirm(deleting ? "Delete this room and its history for everyone?" : departure(s.savedRoom))
    )
      return;
    s.savedRoom?.exit(deleting ? "deleteRoom" : "leaveRoom", back);
  };
  return (
    <>
      <button class="duo-button" type="button" onClick={back}>
        Back to games
      </button>
      {!s.error && (
        <>
          <button
            class="duo-button"
            disabled={!s.signalled}
            type="button"
            onClick={() => exit(false)}
          >
            Leave room
          </button>
          {s.host && (
            <button
              class="duo-button"
              disabled={!s.signalled}
              type="button"
              onClick={() => exit(true)}
            >
              Delete room
            </button>
          )}
        </>
      )}
    </>
  );
}
