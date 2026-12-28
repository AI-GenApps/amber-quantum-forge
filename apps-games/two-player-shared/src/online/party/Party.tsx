import { isTable } from "@repo/duo-protocol/games";
import { colors, manifest, players } from "@repo/duo-protocol/party";
import { useContext, useEffect, useReducer, useState } from "preact/hooks";
import { toDataURL } from "qrcode";
import type { Routes } from "../../shell/routes";
import { useServices } from "../../shell/services";
import { useAddress } from "../address";
import { Editor } from "../Options";
import { Owner } from "../Owner";
import { saved } from "./access";
import { Race } from "./Board";
import { Catalog, Pair, Requests, Scores } from "./Controls";
import { Session } from "./session";
import { TableScreen } from "./TableScreen";
import "../online.css";
import "./party.css";

const name = (seat: number) => players[seat - 1];
export function Party({ invite, snakes, resume: restoring }: Routes["party"]) {
  const owner = useContext(Owner);
  const { router, games } = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const host = restoring ? !!saved()?.startsWith("host:") : invite === undefined;
  const [s] = useState(() => new Session(host, () => redraw(null), snakes));
  const [copied, setCopied] = useState(false);
  const [qr, setQR] = useState("");
  const leave = () => {
    if (
      s.host &&
      s.roster &&
      !s.error &&
      !confirm("Close the room for everyone? Room scores will be cleared.")
    )
      return;
    s.leave();
    router.reset("home");
  };
  useEffect(() => {
    if (restoring) void s.begin(saved()?.replace(/^host:/, "") ?? "", true);
    const save = () => s.save();
    window.addEventListener("pagehide", save);
    if (owner) owner.back = () => s.back(leave);
    return () => {
      window.removeEventListener("pagehide", save);
      if (owner) owner.back = null;
    };
  }, [s]);
  const r = s.roster;
  useAddress(
    !!r,
    r?.phase === "playing" || s.group.pair?.status === "playing" ? r?.selected : null,
  );
  const link = r?.inviteUntil && s.host ? s.link : "";
  useEffect(() => {
    let live = true;
    setCopied(false);
    setQR("");
    if (link)
      void toDataURL(link, { width: 480, margin: 4 })
        .then((url) => {
          if (live) setQR(url);
        })
        .catch(() => {
          if (live) s.fail("Couldn’t create the code. Try again.");
        });
    return () => {
      live = false;
    };
  }, [link, s]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!s.error && s.roster && s.roster.expires <= Date.now()) s.fail("Room ended.");
      s.group.pair?.tick();
      redraw(null);
    }, 500);
    const hidden = () => {
      if (document.hidden) s.group.pair?.pause();
      if (document.hidden && s.roster?.phase === "playing") s.act("pause");
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
      s.close();
    };
  }, [s]);
  const playing = r?.phase === "playing" || r?.phase === "result";
  return (
    <section class="duo-online party">
      <header>
        <button type="button" class="duo-button duo-button--quiet" onClick={leave}>
          {s.roster && !s.error ? (s.host ? "Close room" : "Leave room") : "Back"}
        </button>
        {r?.phase === "playing" && (
          <button type="button" class="duo-button" onClick={() => s.act("pause")}>
            Pause
          </button>
        )}
        <strong>
          {r
            ? r.members.filter((m) => m.online).length + " / " + r.limit + " players"
            : "Multiple Phones"}
        </strong>
      </header>
      <main>
        {s.error ? (
          <p role="alert">{s.error}</p>
        ) : !s.busy ? (
          <>
            <h1>{snakes ? "Snakes & Ladders" : s.host ? "Create a room" : "Join a room"}</h1>
            <Editor room={undefined} />
            <p>2–5 players · One phone each</p>
            <p>
              Play with people you trust. Private games run on our server. Your phones may share
              network addresses.
            </p>
            <button
              type="button"
              class="duo-button duo-button--primary"
              onClick={() => void s.begin(invite)}
            >
              {s.host ? "Create invite" : "Ask to join"}
            </button>
          </>
        ) : s.retrying ? (
          <p>Reconnecting…</p>
        ) : !r ? (
          <p role="status">
            {s.code
              ? (s.waiting ? "Waiting for the next game · " : "Tell the host your number · ") +
                s.code
              : "Connecting…"}
          </p>
        ) : r.selected && !games.some((g) => g.slug === r.selected) ? (
          <p role="status">
            This game is unavailable in this app. Ask the host to choose another game.
          </p>
        ) : r.selected && !isTable(r.selected) && r.selected !== manifest.game ? (
          <Pair session={s} />
        ) : (
          <>
            <strong>You’re {name(s.me?.seat ?? 1)}</strong>
            {!s.canResume && <p>Keep this tab open to stay in the game.</p>}
            {r.phase === "paused" && <strong>Game paused</strong>}
            {r.phase === "starting" && <strong>Get ready…</strong>}
            <Requests session={s} />
            <div class="party-seats">
              {r.members.map((m) => (
                <div
                  key={m.id}
                  data-seat={m.seat}
                  data-active={playing && s.board?.turn === m.seat}
                  style={{ color: colors[m.seat - 1] }}
                >
                  {s.group.summary.cards.find((c) => c.seat === m.seat)?.profile.name} ·{" "}
                  {name(m.seat)} {m.seat === 1 ? "· Host" : ""}
                  {!m.online
                    ? " · Rejoining " + Math.max(0, Math.ceil((m.until - Date.now()) / 1000)) + "s"
                    : playing
                      ? " · " + (s.board?.positions[r.members.indexOf(m)] ?? 0)
                      : m.ready
                        ? " ✓"
                        : ""}
                  {s.host && m.seat !== 1 && (r.phase === "lobby" || r.phase === "paused") && (
                    <button
                      type="button"
                      aria-label={"Remove " + name(m.seat)}
                      onClick={() => {
                        if (confirm("Remove this player and lock the invitation?"))
                          s.act("remove", m.id);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
            {r.phase !== "playing" && <Scores session={s} />}
            {!r.selected && r.members.length >= 2 && <Catalog session={s} />}
            {r.selected && <strong>{games.find((g) => g.slug === r.selected)?.name}</strong>}
            {r.selected === manifest.game && !playing && (
              <details>
                <summary>How to play</summary>
                <p>
                  Take turns rolling. Climb ladders, slide down snakes and reach square 100 first.
                </p>
              </details>
            )}
            {playing &&
              (r.table ? <TableScreen session={s} table={r.table} /> : <Race session={s} />)}
            {r.selected &&
              r.phase !== "playing" &&
              r.phase !== "starting" &&
              r.members.length > 1 && (
                <>
                  {!s.me?.ready ? (
                    <button
                      type="button"
                      class="duo-button duo-button--primary"
                      disabled={!s.connected}
                      onClick={() => s.act("ready")}
                    >
                      {!s.connected
                        ? "Connecting…"
                        : r.phase === "result"
                          ? "Play again"
                          : r.phase === "paused"
                            ? "Resume"
                            : "Ready"}
                    </button>
                  ) : s.host && r.members.every((m) => m.ready) && s.connected ? (
                    <button
                      type="button"
                      class="duo-button duo-button--primary"
                      onClick={() => s.act("start")}
                    >
                      Start game
                    </button>
                  ) : (
                    <p>Waiting for friends…</p>
                  )}
                </>
              )}
            {s.host && r.selected && ["paused", "lobby", "result"].includes(r.phase) && (
              <button type="button" class="duo-button" onClick={() => s.act("reset")}>
                Choose game
              </button>
            )}
            {s.host && r.members.length === r.limit && <p>Room full</p>}
            {s.host &&
              r.phase !== "starting" &&
              r.phase !== "playing" &&
              r.members.length < r.limit && (
                <>
                  <p id="room-invite">
                    {link
                      ? "Code expires in " +
                        Math.max(0, Math.ceil((r.inviteUntil - Date.now()) / 1000)) +
                        "s"
                      : "Code locked or expired"}
                  </p>
                  {link && (
                    <>
                      {qr && <img src={qr} alt="Scan to join the room" />}
                      <input
                        aria-label="Invitation link"
                        readOnly
                        value={link}
                        onFocus={(e) => e.currentTarget.select()}
                      />
                      <div class="party-row">
                        <button
                          type="button"
                          class="duo-button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(link);
                              setCopied(true);
                            } catch {
                              document.querySelector<HTMLInputElement>(".party input")?.select();
                            }
                          }}
                        >
                          {copied ? "Copied" : "Copy link"}
                        </button>
                        {typeof navigator.share === "function" && (
                          <button
                            type="button"
                            class="duo-button"
                            onClick={() =>
                              void navigator
                                .share({ url: link })
                                .catch(() =>
                                  document
                                    .querySelector<HTMLInputElement>(".party input")
                                    ?.select(),
                                )
                            }
                          >
                            Share
                          </button>
                        )}
                        <button type="button" class="duo-button" onClick={() => s.act("lock")}>
                          Lock invite
                        </button>
                      </div>
                    </>
                  )}
                  <button type="button" class="duo-button" onClick={() => s.act("rotate")}>
                    New code
                  </button>
                </>
              )}
          </>
        )}
      </main>
    </section>
  );
}
