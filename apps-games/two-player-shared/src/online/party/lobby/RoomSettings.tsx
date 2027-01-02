import { profile } from "@repo/duo-protocol";
import { type RoomStyle, roomName } from "@repo/duo-protocol/party";
import { Suspense } from "preact/compat";
import { useEffect, useRef, useState } from "preact/hooks";
import { lazy } from "../../../i18n/lazy";
import { rich } from "../../../i18n/rich";
import { palette } from "../../Options";
import { random } from "../access";
import { InvitePanel } from "../InvitePanel";
import { departure } from "../roomNotices";
import { SavedActions } from "../SavedActions";
import { ShowTv } from "../ShowTv";
import { displayName, lobbySeats, type RoomPlayer, roomTitle } from "./data";
import { lobbyText } from "./messages/lobby";
import { RoomSheet } from "./RoomSheet";
import type { SettingsProps } from "./Settings";
import "./settings.css";

const TrucoRules = lazy(() => import("./TrucoRules").then((m) => ({ default: m.TrucoRules })));
const WordLanguage = lazy(() =>
  import("./WordLanguage").then((m) => ({ default: m.WordLanguage })),
);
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
  if (!room || !r || !data || !me) return <p role="status">{lobbyText.reconnecting}</p>;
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
      return say(lobbyText.playerChanged);
    if (!s.signalled || !online || busy) return say(lobbyText.reconnectToSave);
    const requestId = random();
    const revision = r.revision;
    const patch = { ...draft?.patch };
    const own = profile.safeParse({ ...me.profile, name: displayName(me), ...patch });
    if (draft?.mine && !own.success) return say(lobbyText.memberName);
    if (!draft?.mine && patch.name !== undefined) {
      const name = roomName.safeParse(patch.name);
      if (!name.success) return say(lobbyText.roomName);
      patch.name = name.data;
    }
    say(lobbyText.saving);
    wait(true);
    const finish = (message: string) => {
      delete room.settingsReply;
      wait(false);
      if (!message) cancel();
      say(message || lobbyText.saved);
    };
    timeout.current = window.setTimeout(() => finish(lobbyText.saveUnconfirmed), 10000);
    room.settingsReply = (e) => {
      if (!("requestId" in e) || e.requestId !== requestId) return;
      if (e.type === "exitPermit" && target) {
        room.update({ type: "makeHost", requestId, revision, permit: e.permit });
        return;
      }
      if (e.type === "settingsResult" || e.type === "exitRejected") {
        clearTimeout(timeout.current);
        finish(e.type === "settingsResult" && e.ok ? "" : lobbyText.roomChanged);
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
    <div role="status">{offline ? s.error || lobbyText.reconnectToChange : notice}</div>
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
  const name = draft?.mine ? lobbyText.myName : lobbyText.roomNameLabel;
  return (
    <div class="room-settings">
      {!draft && !target && status}
      <fieldset disabled={disabled}>
        <h3>{lobbyText.room}</h3>
        <div class="setting-line">
          <span class="phone-avatar" style={{ background: palette[style.color ?? "sky"] }}>
            {style.avatar ?? "★"}
          </span>
          <bdi>{title}</bdi>
          {s.host && (
            <button type="button" class="duo-button" onClick={() => open(false)}>
              {lobbyText.editRoom}
            </button>
          )}
        </div>
        {(r.selected === "impostor" || r.selected === "charades") && (
          <Suspense fallback={null}>
            <WordLanguage session={s} />
          </Suspense>
        )}
        {r.selected === "truco" && (
          <Suspense fallback={null}>
            <TrucoRules session={s} />
          </Suspense>
        )}
        <ShowTv session={s} />
        <h3>{lobbyText.players}</h3>
        {data.players.map((p) => (
          <div key={p.id}>
            <div class="setting-line">
              <span class="phone-avatar" style={{ background: palette[p.profile.color] }}>
                {p.profile.avatar}
              </span>
              <bdi id={"person-" + p.id}>{displayName(p)}</bdi>
              {p.id === r.you && lobbyText.you}{" "}
              {p.id === r.ownerId && <strong>{lobbyText.host}</strong>}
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
                    {lobbyText.makeHost}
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
                  {rich(lobbyText.remove, { name: <bdi>{displayName(p)}</bdi> })}
                </button>
              </div>
            )}
          </div>
        ))}
        {s.host && !between && <small>{lobbyText.hostBetween}</small>}
        {s.host && between && style.eligible.length < data.players.length - 1 && (
          <small>{lobbyText.hostAfterJoin}</small>
        )}
        <button type="button" class="duo-button" onClick={() => open(true)}>
          {lobbyText.myNameIcon}
        </button>
        <h3>{lobbyText.invitation}</h3>
        <div class="setting-line">
          {r.inviteUntil > Date.now() ? lobbyText.open : lobbyText.locked}
          {s.host && !!r.inviteUntil && (
            <button type="button" class="duo-button" onClick={() => s.act("lock")}>
              {lobbyText.lockInvite}
            </button>
          )}
        </div>
        {s.host && r.members.length < r.limit && (
          <details>
            <summary>{lobbyText.shareOrReplace}</summary>
            <InvitePanel session={s} settings />
          </details>
        )}
      </fieldset>
      <SavedActions session={s} back={leave} disabled={disabled} />
      {(draft || target) && (
        <RoomSheet
          title={
            target
              ? lobbyText.makeHostQuestion
              : draft?.mine
                ? lobbyText.myNameIcon
                : lobbyText.editRoom
          }
          dismiss={lobbyText.cancel}
          close={cancel}
        >
          <div class="room-settings">
            {target ? (
              <p>{rich(lobbyText.makeHostWarning, { name: <bdi>{displayName(target)}</bdi> })}</p>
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
                {!draft?.mine && <small>{lobbyText.nameHint}</small>}
                <strong>{lobbyText.icon}</strong>
                <div class="setting-options">
                  {profile.shape.avatar.options.map((avatar, i) => (
                    <button
                      type="button"
                      disabled={disabled}
                      key={avatar}
                      aria-label={lobbyText.icons[i]}
                      aria-pressed={value.avatar === avatar}
                      onClick={() => change({ avatar })}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
                {!draft?.mine && (
                  <>
                    <strong>{lobbyText.colour}</strong>
                    <div class="setting-options">
                      {profile.shape.color.options.map((color) => (
                        <button
                          type="button"
                          disabled={disabled}
                          key={color}
                          style={{ background: palette[color] }}
                          aria-label={lobbyText.colors[color]}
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
              {target
                ? rich(lobbyText.makeNameHost, { name: <bdi>{displayName(target)}</bdi> })
                : lobbyText.save}
            </button>
          </div>
        </RoomSheet>
      )}
    </div>
  );
}
