import { departure } from "./roomNotices";
import type { Session } from "./session";
export function SavedActions({ session: s, back }: { session: Session; back: () => void }) {
  const exit = async (deleting: boolean) => {
    if (!deleting) await s.savedRoom?.prepareLeave();

    const room = s.savedRoom;
    if (!room) return;
    room.exit(deleting ? "deleteRoom" : "leaveRoom", back, (closes) =>
      confirm(
        closes && !deleting
          ? "Leave this room? Nobody else has finished joining with a saved key. Leaving will close the room for good and delete its history for everyone."
          : deleting
            ? "Delete this room and its history for everyone?"
            : departure(room),
      ),
    );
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
              {room.staying
                ? "Couldn’t confirm you’re still in the room."
                : deleting
                  ? "Couldn’t confirm deletion."
                  : "Couldn’t confirm leaving the room."}{" "}
              Your room key has not been removed.
            </p>
            <button
              type="button"
              class="duo-button"
              onClick={() => {
                room.retryExit();
                if (room.staying || !s.signalled) s.retry();
                s.refresh();
              }}
            >
              Retry
            </button>
            {!room.staying && (
              <button
                type="button"
                class="duo-button"
                onClick={() => {
                  room.stay();
                  s.retry();
                  s.refresh();
                }}
              >
                Stay
              </button>
            )}
          </>
        ) : (
          <p role="status">
            {room.staying
              ? "Checking room membership…"
              : deleting
                ? "Deleting room…"
                : "Leaving room…"}
          </p>
        )}
      </main>
    </section>
  );
}
