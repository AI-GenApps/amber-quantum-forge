import { clear, undo } from "@web-games/two-player-core/room";
import { useEffect, useRef, useState } from "preact/hooks";
import { effectiveReducedMotion, useServices } from "../../shell/services";
import { Canvas, Clock, names, palette, type View } from "./Canvas";
import { Clue } from "./Clue";
import "./sketch.css";
export function Phone({
  view: v,
  seat,
  name,
  socket,
  matchId,
}: {
  view: View;
  seat: number | undefined;
  name: (n: number) => string;
  socket: WebSocket | undefined;
  matchId: string;
}) {
  const services = useServices();
  const [color, choose] = useState(0),
    [size, resize] = useState(1),
    [full, setFull] = useState(false),
    [notice, say] = useState("");
  const command = useRef<(n: number) => void>(null);
  const last = useRef(-Infinity);
  const artist = v.drawer === seat,
    me = v.rows.find((r) => r.seat === seat);
  const drawing = v.phase === "draw",
    reveal = v.phase === "reveal" || v.phase === "result";
  const can = artist && drawing && !!socket;
  const send = (action: unknown) => {
    if (socket?.readyState !== 1) {
      say("Reconnecting…");
      return false;
    }
    socket.send(JSON.stringify({ type: "sketch", round: v.round, matchId, action }));
    return true;
  };
  useEffect(() => {
    if (me?.solved) services.feel.emit("score");
  }, [me?.solved, services.feel]);
  useEffect(() => {
    function receive(e: MessageEvent<string>) {
      const m = JSON.parse(e.data);
      if (m.type === "ink" && m.feedback && m.matchId === matchId && m.round === v.round)
        say(m.feedback);
    }
    socket?.addEventListener("message", receive);
    return () => socket?.removeEventListener("message", receive);
  }, [socket, v.round, matchId]);
  useEffect(() => {
    const vp = window.visualViewport;
    const root = document.querySelector<HTMLElement>(".room-stage");
    function fit() {
      if (root && vp) root.style.setProperty("--sk-height", vp.height + "px");
    }
    vp?.addEventListener("resize", fit);
    fit();
    return () => {
      vp?.removeEventListener("resize", fit);
      root?.style.removeProperty("--sk-height");
    };
  }, []);
  const hits = v.rows.filter((r) => r.solved).map((r) => name(r.seat));
  return (
    <div
      class="online-board contest sketch"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.round}
    >
      <header>
        <span>
          {v.phase === "result" ? (
            "Final scores"
          ) : (
            <>
              {v.round}/{v.rows.length * 2} ·{" "}
              {reveal ? name(v.drawer) + " drew" : artist ? "Your turn" : name(v.drawer) + " draws"}
            </>
          )}
        </span>
        {v.phase !== "result" && <Clock view={v} />}
      </header>
      {v.phase === "waiting" ? (
        <b>Waiting for two players online</b>
      ) : v.phase === "pick" ? (
        <section class="sk-pick">
          <strong>{artist ? "Choose a word" : "Choosing a word…"}</strong>
          {v.choices.map((word, pick) => (
            <button
              type="button"
              key={word}
              onClick={() => {
                if (send({ pick })) services.feel.emit("tap");
              }}
            >
              {word}
            </button>
          ))}
        </section>
      ) : (
        <>
          <Clue view={v} />
          {v.phase !== "result" && (
            <Canvas
              key={v.phase}
              round={v.round}
              matchId={matchId}
              socket={socket}
              {...(can ? { tool: color + 9 * size, command, onFull: setFull } : {})}
              reduced={effectiveReducedMotion(services, services.settings.get())}
            />
          )}
          {reveal ? (
            <section class="sk-scores" role="status">
              {v.skipped && <b>Drawer offline · No points</b>}
              {[...v.rows]
                .sort((a, b) => b.points - a.points)
                .map((r) => (
                  <div key={r.seat}>
                    <span>
                      {r.solved ? "✓ " : ""}
                      {name(r.seat)}
                    </span>
                    <b>+{r.gain}</b>
                    <strong>{r.points}</strong>
                  </div>
                ))}
            </section>
          ) : (
            <section class="sk-toolbox">
              <div role="status">
                {full
                  ? "Canvas is full"
                  : me?.solved
                    ? "Correct!"
                    : !me
                      ? "Watching"
                      : artist
                        ? hits.length
                          ? "Solved · " + hits.join(", ")
                          : "Draw without letters"
                        : notice || "What is it?"}
              </div>
              {artist ? (
                <>
                  <div class="sk-colors">
                    {names.map((label, i) => (
                      <button
                        type="button"
                        aria-label={label}
                        aria-pressed={color === i}
                        style={{ background: palette[i] }}
                        key={label}
                        onClick={() => choose(i)}
                      />
                    ))}
                  </div>
                  <div class="sk-tools">
                    {["Fine", "Medium", "Thick"].map((label, i) => (
                      <button
                        type="button"
                        key={label}
                        aria-pressed={size === i}
                        aria-label={label + " brush"}
                        onClick={() => resize(i)}
                      >
                        <i style={{ width: 6 + i * 5 }} />
                      </button>
                    ))}
                    <button type="button" aria-pressed={color === 8} onClick={() => choose(8)}>
                      Eraser
                    </button>
                    <button type="button" onClick={() => command.current?.(undo)}>
                      Undo
                    </button>
                    <button type="button" onClick={() => command.current?.(clear)}>
                      Clear
                    </button>
                  </div>
                </>
              ) : (
                me &&
                !me.solved && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const input = e.currentTarget.querySelector("input")!;
                      const guess = input.value.trim();
                      if (!guess) return;
                      if (performance.now() - last.current < 350) return say("Slow down");
                      if (send({ guess })) {
                        input.value = "";
                        last.current = performance.now();
                        say("Checking…");
                        input.focus();
                      }
                    }}
                  >
                    <input
                      aria-label="Your guess"
                      placeholder="Your guess"
                      maxLength={40}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellcheck={false}
                      enterKeyHint="send"
                    />
                    <button
                      type="submit"
                      disabled={!socket}
                      onPointerDown={(e) => e.preventDefault()}
                    >
                      Send
                    </button>
                  </form>
                )
              )}
              {!artist && (
                <small>
                  {hits.length ? "Solved · " + hits.join(", ") : "No correct guesses yet"}
                </small>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
