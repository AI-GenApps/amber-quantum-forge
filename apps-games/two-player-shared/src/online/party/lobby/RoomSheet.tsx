import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { roomPath } from "../../../shell/browser";
import { notify } from "../../../shell/notifications";
import { departure } from "../roomNotices";
import { SavedActions } from "../SavedActions";
import { useMenuBack, useModal } from "../Sheet";
import type { Session } from "../session";
import { displayName, type LobbyData } from "./data";

export function RoomSheet({
  title,
  close,
  children,
  history = false,
}: {
  title: string;
  close: () => void;
  children: ComponentChildren;
  history?: boolean;
}) {
  const ref = useModal();
  useMenuBack(close);
  useEffect(() => {
    if (!history) return;
    roomPath("/standings");
    return () => roomPath("/lobby");
  }, [history]);
  return (
    <dialog
      class="game-sheet lobby-sheet"
      aria-label={title}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div class="room-sheet-body">
        <div class="room-heading">
          <h2>{title}</h2>
          <button class="duo-button" type="button" onClick={close}>
            Done
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Actions({
  data,
  session: s,
  close,
  leave,
}: {
  data: LobbyData;
  session: Session;
  close: () => void;
  leave: () => void;
}) {
  return (
    <>
      {s.host && !s.error && (
        <>
          {data.players
            .filter((p) => p.id !== s.roster?.you)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                class="duo-button"
                data-remove={p.seat}
                onClick={() => {
                  if (
                    !confirm(
                      s.savedRoom
                        ? departure(s.savedRoom, displayName(p))
                        : "Remove " + displayName(p) + " and lock the invitation?",
                    )
                  )
                    return;
                  s.act("remove", p.id);
                  close();
                }}
              >
                Remove <bdi>{displayName(p)}</bdi>
              </button>
            ))}
          {!!s.roster?.inviteUntil && (
            <button
              class="duo-button"
              type="button"
              onClick={() => {
                s.act("lock");
                close();
                notify({ id: "duo-lock", text: "Invitation locked" });
              }}
            >
              Lock invite
            </button>
          )}
        </>
      )}
      {s.savedRoom ? (
        <SavedActions session={s} back={leave} />
      ) : (
        <button type="button" class="duo-button" onClick={leave}>
          {s.error ? "Back to games" : s.host ? "Close room" : "Leave room"}
        </button>
      )}
    </>
  );
}
