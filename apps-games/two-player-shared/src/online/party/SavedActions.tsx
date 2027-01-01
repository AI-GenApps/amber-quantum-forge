import { partyText } from "./messages/party";
import { departure } from "./roomNotices";
import type { Session } from "./session";
export function SavedActions({
  session: s,
  back,
  disabled,
}: {
  session: Session;
  back: () => void;
  disabled: boolean;
}) {
  const exit = async (deleting: boolean) => {
    if (!deleting) await s.savedRoom?.prepareLeave();

    const room = s.savedRoom;
    if (!room) return;
    room.exit(deleting ? "deleteRoom" : "leaveRoom", back, (closes) =>
      confirm(
        closes && !deleting
          ? partyText.leaveForGood
          : deleting
            ? partyText.deleteQuestion
            : departure(room),
      ),
    );
    s.refresh();
  };
  return (
    <>
      <button class="duo-button" type="button" onClick={back}>
        {partyText.backToGames}
      </button>
      {!s.error && (
        <>
          <button class="duo-button" disabled={disabled} type="button" onClick={() => exit(false)}>
            {partyText.leaveRoom}
          </button>
          {s.host && (
            <button
              class="duo-button delete-room"
              disabled={disabled}
              type="button"
              onClick={() => exit(true)}
            >
              {partyText.deleteRoom}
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
                ? partyText.stayUnconfirmed
                : deleting
                  ? partyText.deleteUnconfirmed
                  : partyText.leaveUnconfirmed}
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
              {partyText.retry}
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
                {partyText.stay}
              </button>
            )}
          </>
        ) : (
          <p role="status">
            {room.staying
              ? partyText.checkingMembership
              : deleting
                ? partyText.deletingRoom
                : partyText.leavingRoom}
          </p>
        )}
      </main>
    </section>
  );
}
