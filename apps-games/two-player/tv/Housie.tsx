import type { ComponentChildren } from "preact";
import {
  type HousieView,
  labels,
  previous,
} from "../../two-player-shared/src/games/118-housie/display";
import "./housie.css";
export function Housie({
  view: v,
  name,
  children,
  result,
  waiting,
  seq,
}: {
  view: HousieView;
  name: (n: number) => string;
  children: ComponentChildren;
  result: ComponentChildren;
  waiting: boolean;
  seq: number;
}) {
  const current = v.calls.at(-1);
  return (
    <div class="tv-contest tv-housie" data-game="housie" data-seq={seq}>
      <div class="tv-play">
        <div class="hs-now">
          <strong>{current ?? "–"}</strong>
          <div>
            <b>{waiting ? "Waiting for players" : v.calls.length + " / 90 called"}</b>
            <div>
              {previous(v.calls).map((n) => (
                <span>{n}</span>
              ))}
            </div>
          </div>
        </div>
        <div class="tv-card hs-board">
          {Array.from({ length: 90 }, (_, i) => (
            <b key={i} data-called={v.calls.includes(i + 1)} data-current={current === i + 1}>
              {i + 1}
            </b>
          ))}
        </div>
      </div>
      <div class="tv-panel">
        <header>
          <b>Housie</b>
          {children}
        </header>
        {result && <div class="tv-card tv-yellow tv-win">{result}</div>}
        <div class="hs-awards">
          {labels.map((label, i) => {
            const seat = v.prizes[i];
            return (
              <div>
                <span>
                  {label} +{i === 4 ? 3 : 1}
                </span>
                <b class="tv-cut">{seat ? name(seat) : v.ended ? "Unclaimed" : "Open"}</b>
              </div>
            );
          })}
        </div>
        {v.rows.map((r) => (
          <div
            class={"tv-card tv-standing" + (v.winner === r.seat ? " tv-yellow" : "")}
            key={r.seat}
          >
            <div>
              <span class="tv-avatar" data-seat={r.seat}>
                {Array.from(name(r.seat))[0]}
              </span>
              <b class="tv-cut">{name(r.seat)}</b>
            </div>
            <span>{r.hits}/15</span>
            <strong>
              {r.points} {r.points === 1 ? "pt" : "pts"}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}
