import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { text } from "../../two-player-shared/src/games/125-impostor/messages";
import type { ImpostorView } from "../../two-player-shared/src/games/125-impostor/Phone";
import { useLeft } from "../../two-player-shared/src/games/125-impostor/useLeft";
import { fill } from "../../two-player-shared/src/i18n";
import { Avatar } from "./Atmosphere";
import "./impostor.css";

/** Counts a round's new points up once, or shows them at once with reduced motion. */
function Points({ points, gain }: { points: number; gain: number }) {
  const [added, add] = useState(0);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (added >= gain) return;
    const timer = setTimeout(() => add(added + 1), 400);
    return () => clearTimeout(timer);
  }, [added, gain]);
  return <strong>{still ? points : points - gain + Math.min(added, gain)}</strong>;
}

export function Impostor({
  view: v,
  name,
  seq,
  result,
  children,
}: {
  view: ImpostorView;
  name: (n: number) => string;
  seq: number;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const left = useLeft(v);
  const over = v.phase === "reveal" || v.phase === "result";
  const players = v.rows.length;
  const person = (seat: number) => (
    <>
      <Avatar name={name(seat)} seat={seat} />
      <b class="tv-cut">{name(seat)}</b>
    </>
  );
  const speaking = v.seats.indexOf(v.speaker ?? 0);
  const lastTurn = v.lap === 2 && (speaking + 1) % players === (v.round - 1) % players;
  const voted = v.rows.filter((r) => r.voted).length;
  const standings = over ? [...v.rows].sort((a, b) => b.points - a.points) : v.rows;
  return (
    <div
      class="tv-contest tv-imp"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.round}
      data-seq={seq}
    >
      <div class="tv-imp-stage">
        <div class="tv-imp-head">
          <div>
            <h2>{text.categories[v.category]}</h2>
            <span>{fill(text.round, { n: v.round, total: v.rounds })}</span>
          </div>
          {!!v.duration && !over && (
            <div class="tv-imp-ring" role="timer">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="44" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  pathLength="100"
                  stroke-dasharray="100"
                  stroke-dashoffset={100 - (100 * left * 1000) / v.duration}
                />
              </svg>
              <b>{left}</b>
            </div>
          )}
        </div>
        <div class="tv-imp-body">
          {v.phase === "waiting" && <h3>{text.waiting}</h3>}
          {v.phase === "look" && (
            <>
              <h3>{text.look}</h3>
              <div class="tv-imp-backs">
                {v.rows.map((r) => (
                  <div key={r.seat} data-done={r.seen}>
                    <span aria-hidden="true">{r.seen ? "✓" : "?"}</span>
                    <b class="tv-cut">{name(r.seat)}</b>
                  </div>
                ))}
              </div>
            </>
          )}
          {v.phase === "clues" && (
            <>
              <span>{fill(text.lap, { n: v.lap! })}</span>
              <div class="tv-imp-big">{person(v.speaker!)}</div>
              <h3>{fill(text.speaking, { name: name(v.speaker!) })}</h3>
              {!lastTurn && (
                <span>{fill(text.next, { name: name(v.seats[(speaking + 1) % players]!) })}</span>
              )}
            </>
          )}
          {v.phase === "vote" && (
            <>
              <h3>{text.who}</h3>
              <div class="tv-imp-voters">
                {v.rows.map((r) => (
                  <div key={r.seat} data-done={r.voted}>
                    {person(r.seat)}
                    <span aria-hidden="true">{r.voted ? "✓" : ""}</span>
                  </div>
                ))}
              </div>
              <span>{fill(text.voted, { n: voted, total: players })}</span>
            </>
          )}
          {v.phase === "guess" && (
            <>
              <div class="tv-imp-big">{person(v.impostor!)}</div>
              <h3>{fill(text.picking, { name: name(v.impostor!) })}</h3>
            </>
          )}
          {over && (
            <>
              <div class="tv-imp-word tv-card tv-yellow">
                <span>{text.theWord}</span>
                <b>{v.word}</b>
              </div>
              <h3>{fill(text.was, { name: name(v.impostor!) })}</h3>
              <span>{text[v.outcome!]}</span>
              <div class="tv-imp-arrows">
                {v.rows
                  .filter((r) => r.vote !== null)
                  .map((r) => (
                    <div key={r.seat} data-hit={r.vote === v.impostor}>
                      {person(r.seat)}
                      <i aria-hidden="true">→</i>
                      {person(r.vote!)}
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div class="tv-panel">
        <header>
          <b>{ROOM_GAMES.find((g) => g.slug === "impostor")?.name}</b>
          {children}
        </header>
        {result && <div class="tv-card tv-yellow tv-win">{result}</div>}
        <span class="tv-imp-label">{over ? text.gain : text.standings}</span>
        {standings.map((r) => (
          <div
            key={r.seat}
            class="tv-card tv-standing"
            data-seat={r.seat}
            data-hit={over && r.gain > 0}
          >
            <div>
              <Avatar name={name(r.seat)} seat={r.seat} />
              <b class="tv-cut">{name(r.seat)}</b>
            </div>
            <span>
              {over
                ? "+" + r.gain
                : (v.phase === "look" && r.seen) || (v.phase === "vote" && r.voted)
                  ? "✓"
                  : ""}
            </span>
            <Points key={v.round} points={r.points} gain={r.gain} />
          </div>
        ))}
      </div>
    </div>
  );
}
