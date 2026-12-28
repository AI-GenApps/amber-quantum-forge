import { colors, players } from "@repo/duo-protocol/party";
import { jumpAt, squareCell } from "@web-games/two-player-core/games/67-snakes-ladders";
import { useEffect, useReducer, useState } from "preact/hooks";
import { toDataURL } from "qrcode";
import { useServices } from "../../shell/services";
import { saved } from "./access";
import { Session } from "./session";
import "../online.css";
import "./party.css";

const name = (seat: number) => players[seat - 1];
function Race({ session: s }: { session: Session }) {
  const b = s.board;
  if (!b) return <p>Getting the board…</p>;
  return (
    <>
      <strong role="status">
        {b.winner
          ? name(b.winner) + " wins!"
          : b.turn === s.me?.seat
            ? "Your turn"
            : name(b.turn) + " to roll"}{" "}
        {b.die ? " · Rolled " + b.die : ""}
      </strong>
      <div class="party-grid" data-move={b.move}>
        {Array.from({ length: 100 }, (_, i) => {
          const square = i + 1;
          const { row, col } = squareCell(square);
          const jump = jumpAt(square);
          return (
            <div
              key={square}
              style={{ gridRow: 10 - row, gridColumn: col + 1 }}
              data-jump={jump?.kind}
            >
              {square}
              {jump && (
                <small>
                  {jump.kind === "ladder" ? "↑" : "↓"}
                  {jump.to}
                </small>
              )}
              <span>
                {b.seats.map(
                  (seat, k) =>
                    b.positions[k] === square && (
                      <b key={seat} style={{ color: colors[seat - 1] }}>
                        {name(seat)?.slice(0, 1)}
                      </b>
                    ),
                )}
              </span>
            </div>
          );
        })}
      </div>
      {!b.winner && (
        <button
          type="button"
          class="duo-button duo-button--primary"
          disabled={!s.connected || b.turn !== s.me?.seat || s.roster?.phase !== "playing"}
          onClick={() => s.roll()}
        >
          Roll
        </button>
      )}
    </>
  );
}
export function Party({ invite }: { invite?: string }) {
  const { router } = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [s, setSession] = useState(() => new Session(invite === undefined, () => redraw(null)));
  const [copied, setCopied] = useState(false);
  const [qr, setQR] = useState("");
  const resume = saved();
  const r = s.roster;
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
      if (s.roster && s.roster.expires <= Date.now()) s.fail("Party ended.");
      redraw(null);
    }, 1000);
    const hidden = () => {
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
        <button
          type="button"
          class="duo-button duo-button--quiet"
          onClick={() => {
            s.leave();
            router.reset("home");
          }}
        >
          Home
        </button>
        <strong>Snakes &amp; Ladders</strong>
      </header>
      <main>
        {s.error ? (
          <p role="alert">{s.error}</p>
        ) : !s.busy ? (
          <>
            <h1>Play with friends</h1>
            <p>2–5 players · One phone each</p>
            <p>
              Play with people you trust. The host controls the rolls and results. A direct
              connection can share your network address with the other phone.
            </p>
            <button
              type="button"
              class="duo-button duo-button--primary"
              onClick={() => void s.begin(invite)}
            >
              {s.host ? "Create party" : "Ask to join"}
            </button>
            {s.host && resume && (
              <button
                type="button"
                class="duo-button"
                onClick={() => {
                  const guest = new Session(false, () => redraw(null));
                  setSession(guest);
                  void guest.begin(resume, true);
                }}
              >
                Rejoin party
              </button>
            )}
          </>
        ) : s.retrying ? (
          <p>Reconnecting…</p>
        ) : !r ? (
          <p role="status">{s.code ? "Tell the host your number · " + s.code : "Connecting…"}</p>
        ) : (
          <>
            <strong>You’re {name(s.me?.seat ?? 1)}</strong>
            {!s.canResume && <p>Keep this tab open to stay in the game.</p>}
            {r.phase === "paused" && <strong>Game paused</strong>}
            {r.phase === "starting" && <strong>Get ready…</strong>}
            {r.pending.map((p) => (
              <div class="party-row" key={p.id}>
                <strong>{p.code}</strong>
                <button type="button" class="duo-button" onClick={() => s.act("approve", p.id)}>
                  Approve
                </button>
                <button type="button" class="duo-button" onClick={() => s.act("deny", p.id)}>
                  Decline
                </button>
              </div>
            ))}
            <div class="party-seats">
              {r.members.map((m) => (
                <div
                  key={m.id}
                  data-seat={m.seat}
                  data-active={playing && s.board?.turn === m.seat}
                  style={{ color: colors[m.seat - 1] }}
                >
                  {name(m.seat)} {m.seat === 1 ? "· Host" : ""}
                  {!m.online
                    ? " · Rejoining " + Math.max(0, Math.ceil((m.until - Date.now()) / 1000)) + "s"
                    : playing
                      ? " · " + (s.board?.positions[r.members.indexOf(m)] ?? 0)
                      : m.ready
                        ? " ✓"
                        : ""}
                  {s.host && m.seat !== 1 && r.phase === "lobby" && (
                    <button
                      type="button"
                      aria-label={"Remove " + name(m.seat)}
                      onClick={() => s.act("remove", m.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
            {playing && <Race session={s} />}
            {r.phase !== "playing" && r.phase !== "starting" && r.members.length > 1 && (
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
            {s.host && r.phase === "result" && (
              <button type="button" class="duo-button" onClick={() => s.act("reset")}>
                Back to lobby
              </button>
            )}
            {s.host && r.phase === "lobby" && r.members.length < r.limit && (
              <>
                {link && (
                  <>
                    {qr && <img src={qr} alt="Scan to join the party" />}
                    <input
                      aria-label="Party link"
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
