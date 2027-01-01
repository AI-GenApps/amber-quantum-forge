import { clear, undo } from "@web-games/two-player-core/room";
import { useEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { effectiveReducedMotion, useServices } from "../../shell/services";
import { Canvas, Clock, palette, type View } from "./Canvas";
import { Clue } from "./Clue";
import { text } from "./messages";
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
      say(text.reconnecting);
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
        say(text.feedback[m.feedback as keyof typeof text.feedback]);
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
  const solved = fill(text.solved, { names: hits.join(", ") });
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
            text.final
          ) : (
            <>
              {v.round}/{v.rows.length * 2} ·{" "}
              {artist
                ? reveal
                  ? text.youDrew
                  : text.yourTurn
                : fill(reveal ? text.drew : text.draws, { name: name(v.drawer) })}
            </>
          )}
        </span>
        {v.phase !== "result" && <Clock view={v} />}
      </header>
      {v.phase === "waiting" ? (
        <b>{text.waiting}</b>
      ) : v.phase === "pick" ? (
        <section class="sk-pick">
          <strong>{artist ? text.chooseWord : text.choosing}</strong>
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
              {v.skipped && <b>{text.skipped}</b>}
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
                  ? text.full
                  : me?.solved
                    ? text.correct
                    : !me
                      ? text.watching
                      : artist
                        ? hits.length
                          ? solved
                          : text.noLetters
                        : notice || text.whatIsIt}
              </div>
              {artist ? (
                <>
                  <div class="sk-colors">
                    {text.colors.map((label, i) => (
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
                    {text.brushes.map((label, i) => (
                      <button
                        type="button"
                        key={label}
                        aria-pressed={size === i}
                        aria-label={label}
                        onClick={() => resize(i)}
                      >
                        <i style={{ width: 6 + i * 5 }} />
                      </button>
                    ))}
                    <button type="button" aria-pressed={color === 8} onClick={() => choose(8)}>
                      {text.eraser}
                    </button>
                    <button type="button" onClick={() => command.current?.(undo)}>
                      {text.undo}
                    </button>
                    <button type="button" onClick={() => command.current?.(clear)}>
                      {text.clear}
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
                      if (performance.now() - last.current < 350) return say(text.feedback.slow);
                      if (send({ guess })) {
                        input.value = "";
                        last.current = performance.now();
                        say(text.checking);
                        input.focus();
                      }
                    }}
                  >
                    <input
                      aria-label={text.guess}
                      placeholder={text.guess}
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
                      {text.send}
                    </button>
                  </form>
                )
              )}
              {!artist && <small>{hits.length ? solved : text.noneYet}</small>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
