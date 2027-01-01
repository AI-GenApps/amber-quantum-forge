import { useContext, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { fill } from "../i18n";
import { Home } from "../shell/Home";
import type { Routes } from "../shell/routes";
import { useServices } from "../shell/services";
import { useAddress } from "./address";
import { Interrupted } from "./Connection";
import { connect, RoomError } from "./client";
import { enabled } from "./flags";
import { Lobby, type Recovery } from "./lobby";
import { onlineText } from "./messages/online";
import { observe } from "./metrics";
import { Editor } from "./Options";
import { Owner } from "./Owner";
import { inviteLink } from "./origin";
import { qrImage } from "./qr";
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
  const invitationInput = useRef<HTMLInputElement>(null);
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
      !window.confirm(onlineText.closeForBoth)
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
        throw new RoomError(onlineText.otherBrowser, "unsupported");
      if ("slug" in props && props.slug && !slug) throw new RoomError(onlineText.gameUnavailable);
      const session =
        "resume" in props && !fresh
          ? restoreGuest()
          : await connect(slug, "invite" in props ? props.invite : undefined);
      if (!session) throw new RoomError(onlineText.roomEnded, "expired");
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
        setQR(await qrImage(url));
      }
    } catch (err) {
      metrics?.end(err instanceof RoomError ? err.category : "network");
      owner.close();
      rememberGuest(null);
      setError(err instanceof RoomError ? err.message : onlineText.couldNotConnect);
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
    if ("resume" in props || ("scanned" in props && props.scanned)) void begin();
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
            rememberGuest(l.session);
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
  if (current?.match || (current?.game && current.status === "lobby"))
    return <RoomControls room={current} leave={leave} />;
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
              {fill(host ? onlineText.friendSuggests : onlineText.youSuggested, {
                game: title(suggested) ?? "",
              })}
            </strong>
            {host && (
              <button type="button" class="duo-button" onClick={() => current.select(suggested)}>
                {onlineText.playThis}
              </button>
            )}
          </div>
        )}
        {!host && <p>{onlineText.friendChooses}</p>}
        <button type="button" class="duo-link" onClick={leave}>
          {host ? onlineText.closeRoom : onlineText.leaveRoom}
        </button>
      </Home>
    );
  }
  return (
    <section class="duo-online">
      <header>
        <button type="button" class="duo-button duo-button--quiet" onClick={leave}>
          {current ? onlineText.leave : onlineText.back}
        </button>
        <strong>{onlineText.multiplePhones}</strong>
      </header>
      <main>
        {!current && !message && (
          <>
            <h1>{host ? (title(slug) ?? onlineText.createRoom) : onlineText.joinFriend}</h1>
            <p>{onlineText.trust}</p>
            <Editor room={undefined} />
            <button
              type="button"
              disabled={busy}
              class="duo-button duo-button--primary"
              onClick={() => void begin()}
            >
              {busy ? onlineText.connecting : host ? onlineText.createInvite : onlineText.join}
            </button>
          </>
        )}
        {message && (
          <>
            {!interrupted && <p role="alert">{message}</p>}
            {host && (
              <button type="button" class="duo-button" onClick={() => void begin(true)}>
                {onlineText.newInvite}
              </button>
            )}
          </>
        )}
        {current?.status === "invite" && (
          <>
            <h1>{onlineText.scanToPlay}</h1>
            {qr && <img src={qr} alt={onlineText.scanWithOther} />}
            <p>
              {fill(onlineText.timeLeft, {
                game: title(current.game) ?? onlineText.pickTogether,
                n: Math.max(0, Math.ceil((current.deadline - performance.now()) / 1000)),
              })}
            </p>
            <input
              aria-label={onlineText.invitationLink}
              ref={invitationInput}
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
                    invitationInput.current?.select();
                  }
                }}
              >
                {copied ? onlineText.copied : onlineText.copyLink}
              </button>
              {typeof navigator.share === "function" && (
                <button
                  class="duo-button"
                  type="button"
                  onClick={() =>
                    void navigator
                      .share({ url: link })
                      .catch(() => invitationInput.current?.select())
                  }
                >
                  {onlineText.share}
                </button>
              )}
            </div>
          </>
        )}
        {interrupted ? (
          <Interrupted room={current} />
        ) : (
          current?.status === "pairing" && <p role="status">{onlineText.connectingPhones}</p>
        )}
      </main>
    </section>
  );
}
