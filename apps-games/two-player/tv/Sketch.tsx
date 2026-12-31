import type { ComponentChildren } from "preact";
import {
  Canvas,
  Clock,
  type View,
} from "../../two-player-shared/src/games/121-sketch-guess/Canvas";
import { Clue } from "../../two-player-shared/src/games/121-sketch-guess/Clue";
import { sketchSocket } from "./connect";
import "./sketch.css";
export function Sketch({
  view: v,
  name,
  seq,
  result,
  children,
}: {
  view: View;
  name: (n: number) => string;
  seq: number;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const reveal = v.phase === "reveal" || v.phase === "result";
  return (
    <div
      class="tv-contest tv-sketch"
      data-game={v.game}
      data-number={v.round}
      data-phase={v.phase}
      data-seq={seq}
    >
      {v.phase === "draw" || v.phase === "reveal" ? (
        <Canvas key={v.phase} socket={sketchSocket} round={v.round} />
      ) : (
        <div class="tv-play">
          {result ? (
            <>
              <b>Final scores</b>
              <div class="tv-card tv-yellow tv-win">{result}</div>
              <span class="sk-top">{Math.max(...v.rows.map((r) => r.points))} points</span>
            </>
          ) : v.phase === "waiting" ? (
            "Waiting for two players online"
          ) : (
            name(v.drawer) + " is choosing a word…"
          )}
        </div>
      )}
      <div class="tv-panel">
        <header>
          <b>Sketch &amp; Guess</b>
          {children}
        </header>
        <div class="sk-caption">
          <span>
            {result ? (
              "Last word"
            ) : (
              <>
                {v.round}/{v.rows.length * 2} · {name(v.drawer)} {reveal ? "drew" : "draws"}
              </>
            )}
          </span>
          {!result && <Clock view={v} />}
        </div>
        <Clue view={v} />
        {v.skipped && <b>Drawer offline · No points</b>}
        {[...v.rows]
          .sort((a, b) => b.points - a.points)
          .map((r) => (
            <div
              key={r.seat}
              class="tv-card tv-standing"
              data-turn={!reveal && v.phase !== "waiting" && r.seat === v.drawer}
              data-hit={result ? v.order.includes(r.seat) : r.solved}
            >
              <b>
                {r.seat} · {name(r.seat)}
              </b>
              <span>
                {result
                  ? v.order.includes(r.seat)
                    ? "★"
                    : ""
                  : reveal
                    ? "+" + r.gain
                    : r.seat === v.drawer
                      ? "Artist"
                      : r.solved
                        ? "✓ Got it"
                        : "—"}
              </span>
              <strong>{r.points}</strong>
            </div>
          ))}
      </div>
    </div>
  );
}
