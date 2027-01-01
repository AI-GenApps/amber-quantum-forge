import { type Action, best, core, type View } from "@web-games/two-player-core/games/116-poker";
import { useEffect, useState } from "preact/hooks";
import { defineGame, type FullTableProps } from "../../catalog/module";
import { fill } from "../../i18n";
import { Felt } from "./Cards";
import { Controls } from "./Controls";
import { text } from "./messages";
import { handName, playerName } from "./names";
import "./poker.css";
import "./motion.css";

function Results({ v, advance, home }: { v: View; advance(): void; home(): void }) {
  return (
    <div class="mh-results">
      <small>
        {v.done
          ? fill(v.leaders.length > 1 ? text.tie : text.winsMatch, {
              names: v.leaders.map((p) => playerName(p.name)).join(" & "),
            })
          : fill(text.handNumberComplete, { hand: v.hand })}
      </small>
      {v.players
        .filter((p) => p.won)
        .map((p) => (
          <strong key={p.name}>
            {playerName(p.name)} +{p.won} ·{" "}
            {p.cards.length ? handName(best([...p.cards, ...v.board]).label) : text.folded}
          </strong>
        ))}
      <div class="mh-buttons">
        {v.done && (
          <button type="button" onClick={home}>
            {text.home}
          </button>
        )}
        <button type="button" onClick={advance}>
          {v.done ? text.rematch : text.nextHand}
        </button>
      </div>
    </div>
  );
}
function Poker({
  views,
  submit,
  feel,
  phase,
  paused,
  onResume,
  onRematch,
  onHome,
  exit,
}: FullTableProps<View, Action>) {
  const v = views.p1;
  const seat = v.turn === 1 ? "p2" : "p1";
  const human = v.turn === 0 || (!v.solo && v.turn === 1);
  const [holder, setHolder] = useState(-1);
  const [lastHuman, setLastHuman] = useState(0);
  const flip = !v.solo && (human ? v.turn : lastHuman) === 1;
  useEffect(() => {
    if (human) setLastHuman(v.turn);
  }, [human, v.turn]);
  const next = v.players[v.turn];
  useEffect(() => {
    if (paused || v.settled) setHolder(-1);
  }, [paused, v.settled]);
  useEffect(() => {
    if (v.settled) feel.emit("score");
    else if (v.board.length) feel.emit("tap");
  }, [v.board, v.settled, feel]);
  return (
    <div class={`mh ${flip ? "mh-turn" : ""}`}>
      <header>
        <div>
          {text.title}
          <small>
            {fill(text.hand, { hand: v.hand })}
            {v.limit === 5 ? " / 5" : text.elimination}
          </small>
        </div>
        {exit}
      </header>
      <Felt key={v.hand} v={v} />
      <div class="mh-dock">
        {paused ? (
          <button type="button" onClick={onResume}>
            {text.resume}
          </button>
        ) : v.settled ? (
          <Results
            v={v}
            home={onHome}
            advance={() => {
              if (v.done) {
                if (phase === "match-end") onRematch();
              } else submit.p1("next");
            }}
          />
        ) : !human || !v.ready ? (
          <div role="status" class="mh-wait">
            <small>{next ? fill(text.toAct, { name: playerName(next.name) }) : text.dealing}</small>
            <b>♠ ♥ ♦ ♣</b>
          </div>
        ) : !v.solo && holder !== v.turn ? (
          <div class="mh-pass">
            <small>{fill(text.passTo, { name: playerName(next?.name ?? "") })}</small>
            <button
              type="button"
              onClick={() => {
                setHolder(v.turn);
                feel.emit("handoff");
              }}
            >
              {text.ready}
            </button>
          </div>
        ) : (
          <Controls key={v.serial} view={views[seat]} submit={submit[seat]} feel={feel} />
        )}
      </div>
    </div>
  );
}
export const game = defineGame({
  core,
  Seat: Controls,
  FullTable: Poker,
  countResult: (v) => v.leaders.every((p) => p === v.players[0] || p === v.players[1]),
});
