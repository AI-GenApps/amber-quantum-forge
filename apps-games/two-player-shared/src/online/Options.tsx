import { type Profile, profile } from "@repo/duo-protocol";
import { lazy, Suspense } from "preact/compat";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { notify } from "../shell/notifications";
import { useServices } from "../shell/services";
import type { Lobby } from "./lobby";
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
      <bdi>{player.name}</bdi>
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
        <Identity player={value} /> · <span style={{ whiteSpace: "nowrap" }}>Edit profile</span>
      </summary>
      <p>Your friend sees this name, icon and colour.</p>
      <input
        aria-label="Player name"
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
            aria-label={color}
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
          if (!safe.success) return say("Use a short name with letters or numbers.");
          if (savePlayer) {
            setSaving(true);
            const ok = await savePlayer(safe.data, revision);
            setSaving(false);
            if (!ok) return say("Couldn’t sync. Refresh your profile in Settings and try again.");
            setRevision(playerRevision?.() ?? 0);
          } else if (!saveProfile(safe.data))
            return say("Couldn’t save. Check your storage settings.");
          room?.room.update(safe.data, room.peer.send, room.generation);
          room?.change();
          say("Saved");
          notify({ id: "duo-profile", text: "Profile saved", tone: "success" });
        }}
      >
        Save profile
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
        <h2>Play together</h2>
        <button class="duo-link" type="button" onClick={close}>
          Done
        </button>
      </div>
      <button class="phone-option" type="button" onClick={room ? leave : close}>
        <strong>One Phone</strong>
        <small>{room ? "Leave this room · " : ""}Share a screen or play a bot</small>
      </button>
      <div>
        <strong>Multiple Phones</strong>
        <p>Everyone plays on their own phone.</p>
      </div>
      <Editor room={room} />
      {room ? (
        <button type="button" class="duo-button duo-button--primary" onClick={close}>
          Back to room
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
              Create room · 2–5 players
            </button>
          )}
          <button class="duo-button" type="button" onClick={() => setScan(true)}>
            Scan QR code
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
            aria-label="Paste invitation link"
            placeholder="Paste invitation link"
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
                "Paste a game invitation from this site."}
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
            Join room
          </button>
        </>
      )}
    </div>
  );
}
