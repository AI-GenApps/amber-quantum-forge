import { type Profile, profile } from "@repo/duo-protocol";
import { Suspense } from "preact/compat";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { lazy } from "../i18n/lazy";
import { notify } from "../shell/notifications";
import { useServices } from "../shell/services";
import type { Lobby } from "./lobby";
import { onlineText } from "./messages/online";
import { shownName } from "./messages/seats";
import { loadProfile, saveProfile } from "./room";
import { environmentError, invitation, Scanner } from "./Scanner";

const YourRooms = lazy(() => import("./party/YourRooms").then((m) => ({ default: m.YourRooms })));
export const palette = {
  coral: "#ff8c9b",
  sky: "#61d1ff",
  gold: "#ffbc47",
  mint: "#61dfaa",
  lilac: "#b7a0ff",
};
export function Identity({ player }: { player: Profile }) {
  return (
    <strong>
      <span class="phone-avatar" style={{ background: palette[player.color] }}>
        {player.avatar}
      </span>{" "}
      <bdi>{shownName(player.name)}</bdi>
    </strong>
  );
}
export function Editor({ room }: { room: Lobby | undefined }) {
  const { savePlayer, playerRevision } = useServices();
  const [revision, setRevision] = useState(() => playerRevision?.() ?? 0);
  const [saving, setSaving] = useState(false);
  const [value, set] = useState(() => room?.room.me ?? loadProfile());
  const [hint, say] = useState("");
  const edit = (patch: Partial<Profile>) => {
    set({ ...value, ...patch });
    say("");
  };
  return (
    <details class="phone-profile">
      <summary>
        <Identity player={value} /> ·{" "}
        <span style={{ whiteSpace: "nowrap" }}>{onlineText.editProfile}</span>
      </summary>
      <p>{onlineText.profileSeen}</p>
      <input
        aria-label={onlineText.playerName}
        maxLength={20}
        value={value.name}
        onInput={(e) => edit({ name: e.currentTarget.value })}
      />
      <div class="phone-row">
        {profile.shape.avatar.options.map((avatar) => (
          <button
            type="button"
            key={avatar}
            aria-pressed={value.avatar === avatar}
            onClick={() => edit({ avatar })}
          >
            {avatar}
          </button>
        ))}
      </div>
      <div class="phone-row">
        {profile.shape.color.options.map((color) => (
          <button
            type="button"
            key={color}
            aria-label={onlineText.colors[color]}
            aria-pressed={value.color === color}
            onClick={() => edit({ color })}
          >
            <span class="phone-avatar" style={{ background: palette[color] }} />
          </button>
        ))}
      </div>
      <button
        type="button"
        class="duo-button"
        disabled={saving}
        onClick={async () => {
          const safe = profile.safeParse(value);
          if (!safe.success) return say(onlineText.shortName);
          if (savePlayer) {
            setSaving(true);
            const ok = await savePlayer(safe.data, revision);
            setSaving(false);
            if (!ok) return say(onlineText.syncFailed);
            setRevision(playerRevision?.() ?? 0);
          } else if (!saveProfile(safe.data)) return say(onlineText.saveFailed);
          room?.room.update(safe.data, room.peer.send, room.generation);
          room?.change();
          say(onlineText.saved);
          notify({ id: "duo-profile", text: onlineText.profileSaved, tone: "success" });
        }}
      >
        {onlineText.saveProfile}
      </button>
      <span role="status">{hint}</span>
    </details>
  );
}
export function Options({
  room,
  leave,
  close,
}: {
  room: Lobby | undefined;
  leave: (() => void) | undefined;
  close: () => void;
}) {
  const { router } = useServices();
  useEffect(() => {
    if (import.meta.env.VITE_DUO_PARTY === "true") void import("./party/Party");
  }, []);
  const input = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState(false);
  const join = useCallback(
    (invite: string, scanned = false) =>
      invite.startsWith("party=")
        ? router.push("party", { invite: invite.slice(6), scanned })
        : router.push("online", { invite, scanned }),
    [router],
  );
  return (
    <div class="phone-stack">
      <div class="phone-row">
        <h2>{onlineText.playTogether}</h2>
        <button class="duo-link" type="button" onClick={close}>
          {onlineText.done}
        </button>
      </div>
      <button class="phone-option" type="button" onClick={room ? leave : close}>
        <strong>{onlineText.onePhone}</strong>
        <small>{room ? onlineText.leaveShareScreen : onlineText.shareScreen}</small>
      </button>
      <div>
        <strong>{onlineText.multiplePhones}</strong>
        <p>{onlineText.everyonePhone}</p>
      </div>
      <Editor room={room} />
      {room ? (
        <button type="button" class="duo-button duo-button--primary" onClick={close}>
          {onlineText.backToRoom}
        </button>
      ) : (
        <>
          {import.meta.env.VITE_DUO_PARTY === "true" && (
            <Suspense fallback={null}>
              <YourRooms />
            </Suspense>
          )}
          {import.meta.env.VITE_DUO_PARTY === "true" && (
            <button
              type="button"
              class="duo-button duo-button--primary"
              onClick={() => router.push("party", {})}
            >
              {onlineText.createGroup}
            </button>
          )}
          <button class="duo-button" type="button" onClick={() => setScan(true)}>
            {onlineText.scanQr}
          </button>
          {scan && (
            <Scanner
              join={join}
              close={(paste) => {
                setScan(false);
                if (paste) input.current?.focus();
              }}
            />
          )}
          <input
            ref={input}
            aria-label={onlineText.pasteInvitation}
            placeholder={onlineText.pasteInvitation}
            type="url"
            value={link}
            onInput={(e) => {
              setLink(e.currentTarget.value);
              setError(false);
            }}
          />
          {error && (
            <p role="alert">
              {(import.meta.env.VITE_DUO_MOBILE === "true" && environmentError(link)) ||
                onlineText.pasteFromSite}
            </p>
          )}
          <button
            type="button"
            class="duo-button"
            onClick={() => {
              const invite = invitation(link);
              if (invite) join(invite);
              else setError(true);
            }}
          >
            {onlineText.joinRoom}
          </button>
        </>
      )}
    </div>
  );
}
