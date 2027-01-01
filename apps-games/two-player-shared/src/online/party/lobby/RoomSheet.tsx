import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { fill } from "../../../i18n";
import { rich } from "../../../i18n/rich";
import { roomPath } from "../../../shell/browser";
import { notify } from "../../../shell/notifications";
import { useMenuBack, useModal } from "../Sheet";
import type { Session } from "../session";
import { displayName, type LobbyData } from "./data";
import { lobbyText } from "./messages/lobby";

export function RoomSheet({
  title,
  close,
  children,
  history = false,
  dismiss = lobbyText.done,
}: {
  title: string;
  close: () => void;
  children: ComponentChildren;
  history?: boolean;
  dismiss?: string;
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
            {dismiss}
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
                  if (!confirm(fill(lobbyText.removeLock, { name: displayName(p) }))) return;
                  s.act("remove", p.id);
                  close();
                }}
              >
                {rich(lobbyText.remove, { name: <bdi>{displayName(p)}</bdi> })}
              </button>
            ))}
          {!!s.roster?.inviteUntil && (
            <button
              class="duo-button"
              type="button"
              onClick={() => {
                s.act("lock");
                close();
                notify({ id: "duo-lock", text: lobbyText.inviteLocked });
              }}
            >
              {lobbyText.lockInvite}
            </button>
          )}
        </>
      )}

      <button type="button" class="duo-button" onClick={leave}>
        {s.error ? lobbyText.backToGames : s.host ? lobbyText.closeRoom : lobbyText.leaveRoom}
      </button>
    </>
  );
}
