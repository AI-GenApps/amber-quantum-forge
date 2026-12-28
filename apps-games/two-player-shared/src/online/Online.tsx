import { useContext, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { toDataURL } from "qrcode";
import { Home } from "../shell/Home";
import type { Routes } from "../shell/routes";
import { useServices } from "../shell/services";
import { useAddress } from "./address";
import { Board } from "./Board";
import { Interrupted } from "./Connection";
import { connect, RoomError } from "./client";
import { enabled } from "./flags";
import { Lobby, type Recovery } from "./lobby";
import { Mode } from "./Mode";
import { observe } from "./metrics";
import { Editor } from "./Options";
import { Owner } from "./Owner";
import { inviteLink } from "./origin";
import { RoomControls } from "./RoomControls";
import { Roster } from "./Roster";
import { rememberGuest, restoreGuest, saveLobby } from "./room";
import "./online.css";
export function Online(props: Routes["online"]) {
  const { router, games } = useServices();
  const owner = useContext(Owner);
  if (!owner) throw Error("Missing room owner");
  const [, update] = useReducer((n) => n + 1, 0);
  const current = owner.current;
  useAddress(!!current, current?.status === "playing" ? current.game : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [qr, setQR] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const active = useRef(true);
  const host =
    current?.host ?? ("slug" in props || ("resume" in props && restoreGuest()?.seat === "p1"));
  const slug = "slug" in props && props.slug && enabled(props.slug) ? props.slug : null;
  const track = () => observe(host, slug ?? "unknown", "resume" in props);
  const stats = useRef<ReturnType<typeof observe>>(undefined);
  const leave = () => {
    if (
      owner.current?.host &&
      owner.current.status !== "error" &&
      !window.confirm("Close the room for both players? Room scores will be cleared.")
    )
      return;
    if (owner.current?.host)
      try {
        sessionStorage.removeItem("host." + owner.current.session.room);
      } catch {
        console.warn("Storage unavailable");
      }
    rememberGuest(null);
    owner.close();
    router.reset("home");
  };
  const begin = async (fresh = false) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setCopied(false);
    setQR("");
    owner.close();
    if (error || current) stats.current = track();
    const metrics = stats.current;
    metrics?.attempt();
    try {
      if (typeof RTCPeerConnection === "undefined")
        throw new RoomError("Try opening the game in a different browser.", "unsupported");
      if ("slug" in props && props.slug && !slug) throw new RoomError("This game is unavailable.");
      const session =
        "resume" in props && !fresh
          ? restoreGuest()
          : await connect(slug, "invite" in props ? props.invite : undefined);
      if (!session) throw new RoomError("This room has ended. Ask for a new code.", "expired");
      metrics?.admitted(session.game);
      const saved: Recovery | undefined =
        "resume" in props && !fresh && host
          ? JSON.parse(sessionStorage.getItem("host." + session.room) ?? "null")
          : undefined;
      const next = new Lobby(
        session,
        () => {
          if (active.current) update(null);
        },
        metrics,
        undefined,
        saved,
      );
      if (!active.current) {
        next.close();
        return;
      }
      owner.attach(next);
      rememberGuest(session);
      update(null);
      if (host) {
        if (!session.invite) throw Error("No invitation available");
        const url = inviteLink("join", session.room, session.invite);
        setLink(url);
        setQR(await toDataURL(url, { width: 480, margin: 4 }));
      }
    } catch (err) {
      metrics?.end(err instanceof RoomError ? err.category : "network");
      owner.close();
      rememberGuest(null);
      setError(
        err instanceof RoomError
          ? err.message
          : "Couldn’t connect. Check your internet and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  useLayoutEffect(() => {
    stats.current = track();
    owner.back = () => {
      if (owner.current?.status === "playing") owner.current.pause();
      else leave();
    };
    if ("resume" in props) void begin();
    const exit = (e: PageTransitionEvent) => {
      if (!e.persisted) {
        stats.current?.end();
        const l = owner.current;
        if (l?.host && l.status !== "error")
          try {
            sessionStorage.setItem(
              "host." + l.session.room,
              JSON.stringify(saveLobby(l, l.restored)),
            );
            rememberGuest({
              ...l.session,
              expires: l.room.friend ? Date.now() + 30000 : l.session.expires,
            });
          } catch {
            rememberGuest(null);
          }
      }
    };
    window.addEventListener("pagehide", exit);
    return () => {
      active.current = false;
      window.removeEventListener("pagehide", exit);
      stats.current?.end();
      owner.back = null;
      owner.close();
    };
  }, []);
  const message = error || current?.error;
  useLayoutEffect(() => {
    if (message) rememberGuest(null);
  }, [message]);
  const interrupted =
    current?.room.friend && (current.status === "pairing" || current.status === "error");
  const title = (key: string | null) => games.find((g) => g.slug === key)?.name;
  if (current?.status === "lobby" && !current.game) {
    const suggested = current.room.suggested;
    return (
      <Home room={current} leave={leave}>
        <Roster room={current} />
        {suggested && (
          <div class="phone-tools">
            <strong>
              {host ? "Friend suggests" : "You suggested"} {title(suggested)}
            </strong>
            {host && (
              <button type="button" class="duo-button" onClick={() => current.select(suggested)}>
                Play this
              </button>
            )}
          </div>
        )}
        {!host && <p>Your friend will choose the game.</p>}
        <button type="button" class="duo-link" onClick={leave}>
          {host ? "Close room" : "Leave room"}
        </button>
      </Home>
    );
  }
  return (
    <section class="duo-online">
      <header>
        <button type="button" class="duo-button duo-button--quiet" onClick={leave}>
          {current ? "Leave" : "Back"}
        </button>
        {current?.status === "playing" && (
          <button class="duo-button" type="button" onClick={() => current.pause()}>
            Pause
          </button>
        )}
        {current?.status === "lobby" ? (
          <Mode room={current} leave={leave} />
        ) : (
          <strong>{current?.status === "playing" ? "2 players" : "Multiple Phones"}</strong>
        )}
      </header>
      <main>
        {!current && !message && (
          <>
            <h1>{host ? (title(slug) ?? "Create a room") : "Join a friend"}</h1>
            <p>
              Play with someone you trust. The host runs the game. Your phones may share network
              addresses. Internet required.
            </p>
            <Editor room={undefined} />
            <button
              type="button"
              disabled={busy}
              class="duo-button duo-button--primary"
              onClick={() => void begin()}
            >
              {busy ? "Connecting…" : host ? "Create invite" : "Join"}
            </button>
          </>
        )}
        {message && (
          <>
            {!interrupted && <p role="alert">{message}</p>}
            {host && (
              <button type="button" class="duo-button" onClick={() => void begin(true)}>
                New invite
              </button>
            )}
          </>
        )}
        {current?.status === "invite" && (
          <>
            <h1>Scan to play</h1>
            {qr && <img src={qr} alt="Scan this invitation with the other phone’s camera" />}
            <p>
              {title(current.game) ?? "Pick a game together"} ·{" "}
              {Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000))}s left
            </p>
            <input
              aria-label="Invitation link"
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div class="phone-tools">
              <button
                type="button"
                class="duo-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                  } catch {
                    document
                      .querySelector<HTMLInputElement>("[aria-label='Invitation link']")
                      ?.select();
                  }
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              {typeof navigator.share === "function" && (
                <button
                  class="duo-button"
                  type="button"
                  onClick={() =>
                    void navigator
                      .share({ url: link })
                      .catch(() =>
                        document
                          .querySelector<HTMLInputElement>("[aria-label='Invitation link']")
                          ?.select(),
                      )
                  }
                >
                  Share
                </button>
              )}
            </div>
          </>
        )}
        {interrupted ? (
          <Interrupted room={current} />
        ) : (
          current?.status === "pairing" && <p role="status">Connecting phones…</p>
        )}
        {current?.status === "lobby" && <RoomControls room={current} />}
        {current?.status === "playing" && current.match && <Board match={current.match} />}
      </main>
    </section>
  );
}
