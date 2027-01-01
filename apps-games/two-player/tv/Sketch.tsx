import type { ComponentChildren } from "preact";
import {
  Canvas,
  Clock,
  type View,
} from "../../two-player-shared/src/games/121-sketch-guess/Canvas";
import { Clue } from "../../two-player-shared/src/games/121-sketch-guess/Clue";
import { text } from "../../two-player-shared/src/games/121-sketch-guess/messages";
import { fill } from "../../two-player-shared/src/i18n";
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
              <b>{text.final}</b>
              <div class="tv-card tv-yellow tv-win">{result}</div>
              <span class="sk-top">
                {fill(text.points, { n: Math.max(...v.rows.map((r) => r.points)) })}
              </span>
            </>
          ) : v.phase === "waiting" ? (
            text.waiting
          ) : (
            fill(text.isChoosing, { name: name(v.drawer) })
          )}
        </div>
      )}
      <div class="tv-panel">
        <header>
          <b>{text.title}</b>
          {children}
        </header>
        <div class="sk-caption">
          <span>
            {result ? (
              text.lastWord
            ) : (
              <>
                {v.round}/{v.rows.length * 2} ·{" "}
                {fill(reveal ? text.drew : text.draws, { name: name(v.drawer) })}
              </>
            )}
          </span>
          {!result && <Clock view={v} />}
        </div>
        <Clue view={v} />
        {v.skipped && <b>{text.skipped}</b>}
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
                      ? text.artist
                      : r.solved
                        ? text.gotIt
                        : "—"}
              </span>
              <strong>{r.points}</strong>
            </div>
          ))}
      </div>
    </div>
  );
}
