import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { RoomSheet } from "./lobby/RoomSheet";
import { Settings } from "./lobby/Settings";
import "./lobby/lobby.css";
import { displayName } from "./lobby/data";
import { Sheet, useMenuBack } from "./Sheet";
import type { Session } from "./session";

export function GameMenu({
  session: s,
  title,
  leave,
  back,
  active,
  children,
}: {
  session: Session;
  title: string;
  leave: () => void;
  back: () => void;
  active: boolean;
  children: ComponentChildren;
}) {
  const [settings, open] = useState(false);
  const [confirm, set] = useState(false);
  const [sending, send] = useState(false);
  const [failed, fail] = useState(false);
  const room = s.savedRoom;
  const change = room?.change;
  const pending = change && !change.declined;
  const asker = pending && room?.data?.players.find((p) => p.id === change.from);
  const prompt = active && s.host && asker;
  const confirming = active && s.host && !!(confirm || prompt);
  const away = s.roster?.members[0]?.online === false;
  useEffect(() => {
    send(false);
    fail(false);
  }, [change?.requestId, change?.declined, active]);
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => {
      fail(true);
      send(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [sending]);
  const act = (reset: boolean) => {
    if (sending) return;
    send(true);
    fail(false);
    if (reset) s.act("reset");
    else room?.requestChange();
  };
  const close = () => {
    if (prompt) {
      set(false);
      act(false);
    } else if (confirming) set(false);
    else back();
  };
  useMenuBack(() => (settings ? open(false) : close()));
  if (settings && !confirming)
    return (
      <RoomSheet title="Room settings" close={() => open(false)}>
        <Settings session={s} close={() => open(false)} leave={leave} />
      </RoomSheet>
    );
  const disabled = !s.signalled || sending;
  return (
    <Sheet
      key={String(confirming)}
      title={confirming ? "Change game?" : title}
      back={close}
      confirming={confirming}
      description={
        <>
          {prompt && (
            <strong>
              <bdi>{displayName(prompt)}</bdi> asked to change the game.
            </strong>
          )}
          {confirming && (
            <p>This ends the unfinished game for everyone without a score. Earlier scores stay.</p>
          )}
        </>
      }
    >
      {s.host && !s.error ? (
        <button
          class="duo-button"
          type="button"
          disabled={disabled}
          onClick={() => (active && !confirming ? set(true) : act(true))}
        >
          Change game
        </button>
      ) : away ? (
        <p role="status">The host is away. Only the host can change the game.</p>
      ) : !room?.tools?.hostReady || !active || s.watching ? (
        <p>Only the host can change the game</p>
      ) : pending ? (
        <p role="status">
          {change.from === s.roster?.you
            ? "Request sent. Waiting for the host."
            : "Someone already asked to change the game."}
        </p>
      ) : (
        <>
          <button type="button" class="duo-button" disabled={disabled} onClick={() => act(false)}>
            Ask to change game
          </button>
          {change?.declined && change.from === s.roster?.you && (
            <p role="status">The host chose to keep playing.</p>
          )}
        </>
      )}
      {!s.signalled ? (
        <p role="status">Reconnect to change games.</p>
      ) : (
        failed && <p role="alert">No response. Please try again.</p>
      )}
      {!confirming && room && (
        <>
          {room.current?.settings.name && <bdi>{room.current.settings.name}</bdi>}
          <button type="button" class="duo-button" onClick={() => open(true)}>
            Room settings
          </button>
        </>
      )}
      {!confirming && children}
    </Sheet>
  );
}
