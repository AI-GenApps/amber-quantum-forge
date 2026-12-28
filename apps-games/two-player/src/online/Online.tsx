import { useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { toDataURL } from "qrcode";
import { useServices } from "../shell/services";
import { Board } from "./Board";
import { connect, RoomError } from "./client";
import { enabled } from "./flags";
import { Lobby } from "./lobby";
import { observe } from "./metrics";
import "./online.css";
export function Online(props: { slug: string } | { invite: string }) {
  const { router, games } = useServices();
  const [, update] = useReducer((n) => n + 1, 0);
  const refresh = () => update(null);
  const lobby = useRef<Lobby | null>(null);
  const current = lobby.current;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [qr, setQR] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const active = useRef(true);
  const host = "slug" in props;
  const track = () => observe(host, host && enabled(props.slug) ? props.slug : "unknown");
  const stats = useRef<ReturnType<typeof observe>>(undefined);
  const begin = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setCopied(false);
    setQR("");
    lobby.current?.close();
    lobby.current = null;
    if (error || current) stats.current = track();
    const metrics = stats.current;
    metrics?.attempt();
    try {
      if (typeof RTCPeerConnection === "undefined")
        throw new RoomError("Try opening the game in a different browser.", "unsupported");
      if (host && !enabled(props.slug)) throw new RoomError("This game is unavailable.");
      const session = await connect(
        host && enabled(props.slug) ? props.slug : null,
        host ? undefined : props.invite,
      );
      metrics?.admitted(session.game);
      const next = new Lobby(session, refresh, metrics);
      if (!active.current) {
        next.close();
        return;
      }
      lobby.current = next;
      if (host) {
        const url = location.origin + "/#join=" + session.room + "." + session.invite;
        setLink(url);
        setQR(await toDataURL(url, { width: 480, margin: 4 }));
      }
    } catch (err) {
      metrics?.end(err instanceof RoomError ? err.category : "network");
      lobby.current?.close();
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
    const exit = (e: PageTransitionEvent) => {
      if (!e.persisted) stats.current?.end();
    };
    window.addEventListener("pagehide", exit);
    const background = () => {
      if (document.hidden) lobby.current?.pause();
      else lobby.current?.tick();
    };
    window.addEventListener("pagehide", background);
    document.addEventListener("visibilitychange", background);
    const timer = setInterval(() => {
      lobby.current?.tick();
      if (lobby.current?.status === "invite" || lobby.current?.status === "lobby") update(null);
    }, 500);
    return () => {
      active.current = false;
      window.removeEventListener("pagehide", exit);
      stats.current?.end();
      window.removeEventListener("pagehide", background);
      document.removeEventListener("visibilitychange", background);
      clearInterval(timer);
      lobby.current?.close();
    };
  }, []);
  const message = error || current?.error;
  const title = (slug: string) => games.find((g) => g.slug === slug)?.name;
  return (
    <section class="duo-online">
      <header>
        <button
          type="button"
          class="duo-button duo-button--quiet"
          onClick={() => router.reset("home")}
        >
          {current ? "Leave" : "Back"}
        </button>
        <strong>Two phones</strong>
      </header>
      <main>
        {!current && !message && (
          <>
            <h1>{host ? title(props.slug) : "Join a friend"}</h1>
            <p>
              Play with someone you trust. Your devices connect directly when possible and may share
              network addresses. Internet required.
            </p>
            <button
              type="button"
              class="duo-button duo-button--primary"
              disabled={busy}
              onClick={begin}
            >
              {busy ? "Connecting…" : host ? "Create invite" : "Join"}
            </button>
          </>
        )}
        {message && (
          <>
            <p role="alert">{message}</p>
            {host && (
              <button type="button" class="duo-button" onClick={begin}>
                New invite
              </button>
            )}
          </>
        )}
        {!message && current?.status === "invite" && (
          <>
            <h1>Scan to play</h1>
            {qr && <img src={qr} alt="Scan this invitation with the other phone’s camera" />}
            <p>
              {current.game ? title(current.game) : "Choose a game"} ·{" "}
              {Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000))}s left
            </p>
            <input
              aria-label="Invitation link"
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              class="duo-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                } catch {
                  document.querySelector("input")?.select();
                }
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </>
        )}
        {current?.status === "pairing" && <p role="status">Connecting phones…</p>}
        {current?.status === "lobby" && (
          <>
            <h1>{current.game ? title(current.game) : "Choose a game"}</h1>
            {current.peer.diagnostics && (
              <p data-testid="diagnostics">{current.peer.diagnostics.summary()}</p>
            )}
            {current.paused && <strong>Game paused</strong>}
            {current.result && <strong>{current.result}</strong>}
            <p>
              You’re {host ? "Red" : "Blue"} ·{" "}
              {current.theirs ? "Friend ready" : "Friend connected"}
            </p>
            {host && !current.paused && current.games.length > 1 && (
              <select
                aria-label="Choose game"
                class="duo-button"
                value={current.game ?? ""}
                onChange={(e) => {
                  const game = current.games.find((g) => g === e.currentTarget.value);
                  if (game) current.select(game);
                }}
              >
                {current.games.map((g) => (
                  <option key={g} value={g}>
                    {title(g)}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={current.mine}
              class="duo-button duo-button--primary"
              onClick={() => current.ready()}
            >
              {current.mine
                ? "Waiting for friend…"
                : current.paused
                  ? "Resume"
                  : current.result
                    ? "Rematch"
                    : "Ready"}
            </button>
          </>
        )}
        {current?.status === "playing" && current.match && <Board match={current.match} />}
      </main>
    </section>
  );
}
