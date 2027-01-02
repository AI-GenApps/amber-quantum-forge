import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { text } from "../../two-player-shared/src/games/126-charades/messages";
import type { CharadesView } from "../../two-player-shared/src/games/126-charades/Phone";
import { fill } from "../../two-player-shared/src/i18n";
import { useLeft } from "../../two-player-shared/src/online/party/useLeft";
import { Avatar } from "./Atmosphere";
import "./charades.css";

/** Says "New word" for two seconds after the actor changes it. */
function useChanged(skips: number) {
  const [shown, show] = useState(false);
  useEffect(() => {
    show(skips > 0);
    const timer = setTimeout(() => show(false), 2000);
    return () => clearTimeout(timer);
  }, [skips]);
  return shown;
}

export function Charades({
  view: v,
  name,
  seq,
  result,
  children,
}: {
  view: CharadesView;
  name: (n: number) => string;
  seq: number;
  result: ComponentChildren;
  children: ComponentChildren;
}) {
  const left = useLeft(v);
  const changed = useChanged(v.skips);
  const over = v.phase === "result";
  const late = v.phase === "act" && v.duration > 10000 && left <= 10;
  const standings = over ? [...v.rows].sort((a, b) => b.points - a.points) : v.rows;
  const person = (seat: number) => (
    <div class="tv-cha-person">
      <Avatar name={name(seat)} seat={seat} />
      <b class="tv-cut">{name(seat)}</b>
    </div>
  );
  const long = (v.word?.length ?? 0) > 12;
  const title = over ? text.final : text.categories[v.category];
  const line =
    v.phase === "ready"
      ? fill(text.gettingReady, { name: name(v.actor) })
      : v.phase === "act"
        ? text.aloud
        : v.phase === "credit"
          ? text.who
          : "";
  return (
    <div
      class="tv-contest tv-cha"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.number}
      data-late={late}
      data-seq={seq}
    >
      <div class="tv-cha-stage">
        <div class="tv-cha-head">
          <h2 data-long={title.length > 18}>{title}</h2>
          <span>{fill(text.turn, { n: v.number, total: v.turns })}</span>
        </div>
        <div class="tv-cha-body">
          {v.phase === "waiting" && <h3>{text.waiting}</h3>}
          {!!line && (
            <>
              <div class="tv-cha-actor">
                {person(v.actor)}
                <div class="tv-cha-ring" role="timer" data-paused={v.phase === "credit"}>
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
                    {late && <circle cx="50" cy="50" r="44" pathLength="100" />}
                  </svg>
                  <b>{left}</b>
                </div>
              </div>
              {changed && <span class="tv-cha-new">{text.changed}</span>}
              <h3>{line}</h3>
            </>
          )}
          {v.phase === "reveal" && (
            <>
              {v.word && (
                <div class="tv-cha-word tv-card tv-yellow" data-long={long}>
                  <span>{text.theWord}</span>
                  <b>{v.word}</b>
                </div>
              )}
              {v.guesser !== null && (
                <div class="tv-cha-guesser">
                  <Avatar name={name(v.guesser)} seat={v.guesser} />
                </div>
              )}
              <h3>
                {v.outcome === "guessed"
                  ? fill(text.gotIt, { name: name(v.guesser!) })
                  : v.outcome === "missed"
                    ? text.noneGot
                    : fill(text.absent, { name: name(v.actor) })}
              </h3>
            </>
          )}
          {over && (
            <div class="tv-cha-podium">
              {standings.map((r) => (
                <div key={r.seat} data-first={r.points === standings[0]!.points}>
                  {person(r.seat)}
                  <strong>{r.points}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div class="tv-panel">
        <header>
          <b>{ROOM_GAMES.find((g) => g.slug === "charades")?.name}</b>
          {children}
        </header>
        {result && <div class="tv-card tv-yellow tv-win">{result}</div>}
        {v.phase === "reveal" && v.rows.some((r) => r.gain) && (
          <span class="tv-cha-label">{text.gain}</span>
        )}
        {standings.map((r) => (
          <div
            key={r.seat}
            class="tv-card tv-standing"
            data-seat={r.seat}
            data-actor={!over && r.seat === v.actor}
            data-hit={r.gain > 0}
          >
            <div>
              <Avatar name={name(r.seat)} seat={r.seat} />
              <b class="tv-cut">{name(r.seat)}</b>
            </div>
            <span>{r.gain ? "+" + r.gain : ""}</span>
            <strong>{r.points}</strong>
          </div>
        ))}
        {v.next !== null && (
          <b class="tv-cha-next tv-cut">{fill(text.next, { name: name(v.next) })}</b>
        )}
      </div>
    </div>
  );
}
