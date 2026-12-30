import { root } from "@repo/duo-protocol/party";
import { tvCode } from "@repo/duo-protocol/tv";
import { useEffect, useRef, useState } from "preact/hooks";
import { useCast } from "../cast/useCast";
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
  const [casting, track] = useState(false);
  const cast = useCast(
    initial ? undefined : access.room,
    async (pairing) => {
      track(true);
      set(pairing);
      await send(false, pairing, true);
    },
    say,
  );
  const awaitingDecision = useRef(false);
  useEffect(
    () => () => {
      if (awaitingDecision.current) void cast.stop();
    },
    [],
  );
  useEffect(() => {
    if (casting && replace && !cast.name && !busy && !cast.connecting) {
      awaitingDecision.current = false;
      track(false);
      confirm(undefined);
      set("");
      say("Casting stopped.");
    }
  }, [casting, replace, cast.name, busy, cast.connecting]);
  const locked = busy || cast.connecting;
  async function cancelCast() {
    awaitingDecision.current = false;
    track(false);
    set("");
    await cast.stop();
  }
  async function send(remove = false, pairing = code, fromCast = casting) {
    awaitingDecision.current = fromCast;
    wait(true);
    try {
      const res = await fetch(serviceOrigin + root + "/" + access.room + "/tv", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + access.secret },
        body: JSON.stringify(remove ? { disconnect } : { code: pairing, replace }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 409 && !remove) {
        const current = (await res.json()).replace;
        if (!current) {
          confirm(undefined);
          if (fromCast) await cancelCast();
          say("The TV changed. Try again.");
          return;
        }
        confirm(current);
        say("This room is already on a TV. Replace it?");
        return;
      }
      confirm(undefined);
      if (res.ok) {
        awaitingDecision.current = false;
        if (fromCast) cast.paired();
        set("");
        track(false);
        say(remove ? "TV disconnected" : fromCast ? "" : "TV connected");
      } else {
        if (fromCast) await cancelCast();
        say(
          res.status === 429
            ? "Too many tries. Wait a minute."
            : res.status === 410
              ? fromCast
                ? "Cast timed out. Try again."
                : "Code expired. Try the new TV code."
              : "Check the room and try again.",
        );
      }
    } catch {
      if (fromCast) {
        confirm(undefined);
        await cancelCast();
      }
      say("Couldn’t connect. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div class="tv-form">
      {!replace && (
        <>
          {cast.label && (
            <>
              {cast.showing && !locked && (
                <strong role="status">
                  Showing on <bdi>{cast.name}</bdi>
                </strong>
              )}
              <button
                type="button"
                class="duo-button"
                disabled={locked}
                onClick={() => {
                  if (cast.name) void cast.stop();
                  else void cast.start();
                }}
              >
                {cast.label}
              </button>
            </>
          )}
          <p>
            Open <b>{publicOrigin().replace(/^https?:\/\//, "")}/tv</b> on the big screen.
          </p>
          <button type="button" class="duo-button" disabled={locked} onClick={() => camera(true)}>
            Scan QR code
          </button>
          <label>
            Or enter the TV code
            <input
              aria-label="TV code"
              placeholder="ABC 234"
              value={value}
              autoComplete="off"
              disabled={locked}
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
        disabled={!code || locked}
        onClick={() => void send()}
      >
        {replace ? "Replace TV" : "Connect TV"}
      </button>
      {replace ? (
        <button
          type="button"
          class="duo-button"
          disabled={locked}
          onClick={() => {
            if (casting) void cancelCast();
            confirm(undefined);
            say("");
          }}
        >
          Cancel
        </button>
      ) : (
        disconnect &&
        !cast.showing && (
          <button
            type="button"
            class="duo-button"
            disabled={locked}
            onClick={() => void send(true)}
          >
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
