import { type Action, best, core, type View } from "@web-games/two-player-core/games/116-poker";
import { useEffect, useState } from "preact/hooks";
import { defineGame, type FullTableProps } from "../../catalog/module";
import { Felt } from "./Cards";
import { Controls } from "./Controls";
import "./poker.css";
import "./motion.css";

function Results({ v, advance, home }: { v: View; advance(): void; home(): void }) {
  return (
    <div class="mh-results">
      <small>
        {v.done
          ? v.leaders.map((p) => p.name).join(" & ") +
            (v.leaders.length > 1 ? " tie" : " wins the match")
          : "Hand " + v.hand + " complete"}
      </small>
      {v.players
        .filter((p) => p.won)
        .map((p) => (
          <strong key={p.name}>
            {p.name} +{p.won} ·{" "}
            {p.cards.length ? best([...p.cards, ...v.board]).label : "Everyone else folded"}
          </strong>
        ))}
      <div class="mh-buttons">
        {v.done && (
          <button type="button" onClick={home}>
            Home
          </button>
        )}
        <button type="button" onClick={advance}>
          {v.done ? "Rematch" : "Next hand"}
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
          Midnight Hold’em
          <small>
            Hand {v.hand}
            {v.limit === 5 ? " / 5" : " · Elimination"}
          </small>
        </div>
        {exit}
      </header>
      <Felt key={v.hand} v={v} />
      <div class="mh-dock">
        {paused ? (
          <button type="button" onClick={onResume}>
            Resume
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
            <small>{next ? next.name + " to act" : "Dealing"}</small>
            <b>♠ ♥ ♦ ♣</b>
          </div>
        ) : !v.solo && holder !== v.turn ? (
          <div class="mh-pass">
            <small>{next?.name}’s turn · Pass the device</small>
            <button
              type="button"
              onClick={() => {
                setHolder(v.turn);
                feel.emit("handoff");
              }}
            >
              I’m ready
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
