import { departure } from "./roomNotices";
import type { Session } from "./session";
export function SavedActions({ session: s, back }: { session: Session; back: () => void }) {
  const exit = async (deleting: boolean) => {
    if (!deleting) await s.savedRoom?.prepareLeave();

    if (
      !s.savedRoom ||
      !confirm(deleting ? "Delete this room and its history for everyone?" : departure(s.savedRoom))
    )
      return;
    s.savedRoom.exit(deleting ? "deleteRoom" : "leaveRoom", back);
    s.refresh();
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

export function ExitStatus({ session: s }: { session: Session }) {
  const room = s.savedRoom;
  if (!room?.exiting) return null;
  const deleting = room.exiting === "deleteRoom";
  const failed = room.exitFailed;
  return (
    <section class="duo-online party">
      <main>
        {failed ? (
          <>
            <p role="alert">
              {deleting ? "Couldn’t confirm deletion." : "Couldn’t confirm leaving the room."} Your
              room key has not been removed.
            </p>
            <button
              type="button"
              class="duo-button"
              onClick={() => {
                room.retryExit();
                if (!s.signalled) s.retry();
                s.refresh();
              }}
            >
              Retry
            </button>
            <button
              type="button"
              class="duo-button"
              onClick={() => {
                room.stay();
                if (!s.signalled) s.retry();
                s.refresh();
              }}
            >
              Stay
            </button>
          </>
        ) : (
          <p role="status">{deleting ? "Deleting room…" : "Leaving room…"}</p>
        )}
      </main>
    </section>
  );
}
