import { root } from "@repo/duo-protocol/party";
import { tvCode } from "@repo/duo-protocol/tv";
import { useEffect, useState } from "preact/hooks";
import { publicOrigin, serviceOrigin } from "../origin";
import { Scanner } from "../Scanner";
import { tvLink } from "../tvLink";
import { roomTitle } from "./lobby/data";
import { RoomSheet } from "./lobby/RoomSheet";
import { type RoomKey, rooms } from "./remembered";
import { type Entry, lookup } from "./roomList";
import type { Session } from "./session";
import "./stage.css";
import "./lobby/lobby.css";
import "./show-tv.css";

function read(text: string) {
  const code = tvLink(text) ?? text.trim().toUpperCase().replaceAll(" ", "");
  return tvCode.safeParse(code).success ? code : null;
}
type Key = Pick<RoomKey, "room" | "secret">;
function Connect({
  access,
  initial = "",
  disconnect,
}: {
  access: Key;
  initial?: string;
  disconnect?: string | undefined;
}) {
  const [value, set] = useState(initial);
  const [scan, camera] = useState(false);
  const [replace, confirm] = useState<string>();
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const code = read(value);
  async function send(remove = false) {
    wait(true);
    try {
      const res = await fetch(serviceOrigin + root + "/" + access.room + "/tv", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + access.secret },
        body: JSON.stringify(remove ? { disconnect } : { code, replace }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 409) {
        confirm((await res.json()).replace);
        say("This room is already on a TV. Replace it?");
        return;
      }
      confirm(undefined);
      if (res.ok) {
        set("");
        say(remove ? "TV disconnected" : "TV connected");
      } else
        say(
          res.status === 429
            ? "Too many tries. Wait a minute."
            : res.status === 410
              ? "Code expired. Try the new TV code."
              : "Check the room and try again.",
        );
    } catch {
      say("Couldn’t connect. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div class="tv-form">
      {!replace && (
        <>
          <p>
            Open <b>{publicOrigin().replace(/^https?:\/\//, "")}/tv</b> on the big screen.
          </p>
          <button type="button" class="duo-button" onClick={() => camera(true)}>
            Scan QR code
          </button>
          <label>
            Or enter the TV code
            <input
              aria-label="TV code"
              placeholder="ABC 234"
              value={value}
              autoComplete="off"
              disabled={busy}
              onInput={(e) => {
                set(e.currentTarget.value);
                say("");
              }}
            />
          </label>
        </>
      )}
      {message && <strong role="status">{message}</strong>}
      <button
        type="button"
        class="duo-button duo-button--primary"
        disabled={!code || busy}
        onClick={() => void send()}
      >
        {replace ? "Replace TV" : "Connect TV"}
      </button>
      {replace ? (
        <button
          type="button"
          class="duo-button"
          onClick={() => {
            confirm(undefined);
            say("");
          }}
        >
          Cancel
        </button>
      ) : (
        disconnect && (
          <button type="button" class="duo-button" disabled={busy} onClick={() => void send(true)}>
            Disconnect TV
          </button>
        )
      )}
      {scan && (
        <Scanner
          read={read}
          join={(v) => {
            camera(false);
            set(v);
            say("");
          }}
          close={() => camera(false)}
        />
      )}
    </div>
  );
}
export function ShowTv({ session: s }: { session: Session }) {
  const [open, show] = useState(false);
  const tv = s.savedRoom?.roster?.tv;
  return (
    <>
      <button class="duo-button" type="button" onClick={() => show(true)}>
        Show on TV{tv ? " · Connected" : ""}
      </button>
      {open && (
        <RoomSheet title="Show on TV" close={() => show(false)}>
          <Connect access={s.tvKey} disconnect={tv?.canDisconnect ? tv.id : undefined} />
        </RoomSheet>
      )}
    </>
  );
}
export function ChooseRoom({ code, close }: { code: string; close?: () => void }) {
  const [list, set] = useState<Entry[]>();
  const [selected, choose] = useState<Entry>();
  const [open, show] = useState(true);
  useEffect(() => {
    void Promise.all(rooms().map((k) => lookup(k))).then((items) =>
      set(items.filter((e) => e.status !== "gone")),
    );
  }, []);
  if (!open) return null;
  return (
    <section class="duo-online party tv-choose">
      <RoomSheet
        title="Show on TV"
        close={() => {
          show(false);
          close?.();
        }}
      >
        {!list ? (
          "Finding rooms…"
        ) : !list.length ? (
          "Open or create a room first."
        ) : selected ? (
          <>
            <strong>{selected.data && roomTitle(selected.data, selected.key.member)}</strong>
            <Connect access={selected.key} initial={code} />
            {list.length > 1 && (
              <button type="button" class="duo-button" onClick={() => choose(undefined)}>
                Choose another room
              </button>
            )}
          </>
        ) : (
          <>
            <p>Choose a room to show on this TV.</p>
            {list.map((e) => (
              <button
                type="button"
                class="duo-button"
                disabled={!e.data}
                onClick={() => choose(e)}
                key={e.key.member}
              >
                {e.data ? roomTitle(e.data, e.key.member) : "Room offline"}
              </button>
            ))}
          </>
        )}
      </RoomSheet>
    </section>
  );
}
