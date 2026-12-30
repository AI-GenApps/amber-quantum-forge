import { profile } from "@repo/duo-protocol";
import { type RoomStyle, roomName } from "@repo/duo-protocol/party";
import { useEffect, useRef, useState } from "preact/hooks";
import { palette } from "../../Options";
import { random } from "../access";
import { InvitePanel } from "../InvitePanel";
import { departure } from "../roomNotices";
import { SavedActions } from "../SavedActions";
import { ShowTv } from "../ShowTv";
import { displayName, lobbySeats, type RoomPlayer, roomTitle } from "./data";
import { RoomSheet } from "./RoomSheet";
import type { SettingsProps } from "./Settings";
import "./settings.css";

type Draft = { mine: boolean; patch: RoomStyle };
export function RoomSettings({ session: s, leave, close }: SettingsProps) {
  const room = s.savedRoom;
  const data = room?.current && lobbySeats(room.current);
  const r = room?.roster;
  const [draft, edit] = useState<Draft>();
  const [target, select] = useState<RoomPlayer>();
  const [notice, say] = useState("");
  const timeout = useRef(0);
  const [busy, wait] = useState(false);
  const [online, connect] = useState(navigator.onLine);
  useEffect(() => {
    const change = () => connect(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  useEffect(
    () => () => {
      clearTimeout(timeout.current);
      if (room) delete room.settingsReply;
    },
    [room],
  );
  const me = data?.players.find((p) => p.id === r?.you);
  if (!room || !r || !data || !me) return <p role="status">Reconnecting…</p>;
  const style = data.settings;
  const offline = !online || !s.signalled || !!s.error;
  const disabled = offline || busy;
  const title = roomTitle(data, r.you);
  const between = r.phase === "lobby" && !r.selected;
  const cancel = () => {
    edit(undefined);
    select(undefined);
    say("");
  };
  const submit = () => {
    if (
      target &&
      !data.players.some((p) => p.id === target.id && displayName(p) === displayName(target))
    )
      return say("The player changed. Close this sheet and choose again.");
    if (!s.signalled || !online || busy) return say("Reconnect to save changes.");
    const requestId = random();
    const revision = r.revision;
    const patch = { ...draft?.patch };
    const own = profile.safeParse({ ...me.profile, name: displayName(me), ...patch });
    if (draft?.mine && !own.success)
      return say("Use up to 20 letters, numbers or simple punctuation.");
    if (!draft?.mine && patch.name !== undefined) {
      const name = roomName.safeParse(patch.name);
      if (!name.success) return say("Use up to 24 characters without control or direction marks.");
      patch.name = name.data;
    }
    say("Saving…");
    wait(true);
    const finish = (message: string) => {
      delete room.settingsReply;
      wait(false);
      if (!message) cancel();
      say(message || "Changes saved");
    };
    timeout.current = window.setTimeout(
      () => finish("Save not confirmed. Check the room and try again."),
      10000,
    );
    room.settingsReply = (e) => {
      if (!("requestId" in e) || e.requestId !== requestId) return;
      if (e.type === "exitPermit" && target) {
        room.update({ type: "makeHost", requestId, revision, permit: e.permit });
        return;
      }
      if (e.type === "settingsResult" || e.type === "exitRejected") {
        clearTimeout(timeout.current);
        finish(
          e.type === "settingsResult" && e.ok
            ? ""
            : "The room changed. Check the details and try again.",
        );
      }
    };
    room.update(
      target
        ? {
            type: "prepareExit",
            action: "makeHost",
            successorId: target.id,
            sequence: r.sequence,
            requestId,
            revision,
          }
        : draft?.mine
          ? { type: "editMember", profile: own.data, requestId }
          : { type: "editRoom", patch, requestId, authorityEpoch: r.authorityEpoch },
    );
  };
  const status = (
    <div role="status">{offline ? s.error || "Reconnect to change room settings." : notice}</div>
  );
  const value = {
    ...(draft?.mine
      ? { ...me.profile, name: displayName(me) }
      : { avatar: "★", color: "sky", ...style }),
    ...draft?.patch,
  };
  const change = (patch: RoomStyle) => {
    if (draft) edit({ ...draft, patch: { ...draft.patch, ...patch } });
    say("");
  };
  const open = (mine: boolean) => {
    edit({ mine, patch: {} });
    say("");
  };
  const name = draft?.mine ? "My name" : "Room name";
  return (
    <div class="room-settings">
      {!draft && !target && status}
      <fieldset disabled={disabled}>
        <h3>Room</h3>
        <div class="setting-line">
          <span class="phone-avatar" style={{ background: palette[style.color ?? "sky"] }}>
            {style.avatar ?? "★"}
          </span>
          <bdi>{title}</bdi>
          {s.host && (
            <button type="button" class="duo-button" onClick={() => open(false)}>
              Edit room
            </button>
          )}
        </div>
        <ShowTv session={s} />
        <h3>Players</h3>
        {data.players.map((p) => (
          <div key={p.id}>
            <div class="setting-line">
              <span class="phone-avatar" style={{ background: palette[p.profile.color] }}>
                {p.profile.avatar}
              </span>
              <bdi id={"person-" + p.id}>{displayName(p)}</bdi>
              {p.id === r.you && "You"} {p.id === r.ownerId && <strong>Host</strong>}
            </div>
            {s.host && p.id !== r.you && (
              <div class="setting-line">
                {between && style.eligible.includes(p.id) && (
                  <button
                    type="button"
                    class="duo-button"
                    aria-describedby={"person-" + p.id}
                    onClick={() => {
                      select(p);
                      say("");
                    }}
                  >
                    Make host
                  </button>
                )}
                <button
                  type="button"
                  data-remove={p.seat}
                  class="duo-button"
                  onClick={() => {
                    if (confirm(departure(room, displayName(p), p.id))) {
                      s.act("remove", p.id);
                      close();
                    }
                  }}
                >
                  Remove <bdi>{displayName(p)}</bdi>
                </button>
              </div>
            )}
          </div>
        ))}
        {s.host && !between && <small>Make someone host in the lobby between games.</small>}
        {s.host && between && style.eligible.length < data.players.length - 1 && (
          <small>Players can become host once they finish joining with a saved key.</small>
        )}
        <button type="button" class="duo-button" onClick={() => open(true)}>
          My name and icon
        </button>
        <h3>Invitation</h3>
        <div class="setting-line">
          {r.inviteUntil > Date.now() ? "Open" : "Locked"}
          {s.host && !!r.inviteUntil && (
            <button type="button" class="duo-button" onClick={() => s.act("lock")}>
              Lock invite
            </button>
          )}
        </div>
        {s.host && r.members.length < r.limit && (
          <details>
            <summary>Share or replace link</summary>
            <InvitePanel session={s} settings />
          </details>
        )}
      </fieldset>
      <SavedActions session={s} back={leave} disabled={disabled} />
      {(draft || target) && (
        <RoomSheet
          title={target ? "Make host?" : draft?.mine ? "My name and icon" : "Edit room"}
          dismiss="Cancel"
          close={cancel}
        >
          <div class="room-settings">
            {target ? (
              <p>
                Make <bdi>{displayName(target)}</bdi> the host? They’ll control invitations, game
                choice and deletion. You’ll stay as a player.
              </p>
            ) : (
              <>
                <label>
                  {name}
                  <input
                    dir="auto"
                    disabled={disabled}
                    value={value.name ?? ""}
                    maxLength={draft?.mine ? 20 : 512}
                    onInput={(e) => change({ name: e.currentTarget.value })}
                  />
                </label>
                {!draft?.mine && (
                  <small>Up to 24 characters. Leave blank for players’ names.</small>
                )}
                <strong>Icon</strong>
                <div class="setting-options">
                  {profile.shape.avatar.options.map((avatar, i) => (
                    <button
                      type="button"
                      disabled={disabled}
                      key={avatar}
                      aria-label={["Sun", "Star", "Moon", "Heart", "Diamond"][i]}
                      aria-pressed={value.avatar === avatar}
                      onClick={() => change({ avatar })}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
                {!draft?.mine && (
                  <>
                    <strong>Colour</strong>
                    <div class="setting-options">
                      {profile.shape.color.options.map((color) => (
                        <button
                          type="button"
                          disabled={disabled}
                          key={color}
                          style={{ background: palette[color] }}
                          aria-label={color}
                          aria-pressed={value.color === color}
                          onClick={() => change({ color })}
                        >
                          {value.color === color ? "✓" : ""}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
            {status}
            <button
              type="button"
              class="duo-button duo-button--primary"
              disabled={disabled || (!draft?.mine && !s.host)}
              onClick={submit}
            >
              {target ? (
                <>
                  Make <bdi>{displayName(target)}</bdi> host
                </>
              ) : (
                "Save"
              )}
            </button>
          </div>
        </RoomSheet>
      )}
    </div>
  );
}
