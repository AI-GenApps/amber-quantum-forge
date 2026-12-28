import { best, rank, suit, type View } from "@web-games/two-player-core/games/116-poker";

import { Portrait } from "./Portrait";
export function Card({ id, lit = false }: { id?: number | undefined; lit?: boolean }) {
  if (id === undefined)
    return (
      <i class="mh-card mh-back" aria-hidden="true">
        ♠
      </i>
    );
  const r = rank(id),
    s = suit(id);
  const face = ["J", "Q", "K", "A"][r - 11] ?? r;
  const symbol = "♠♥♦♣"[s];
  return (
    <i class={`mh-card ${s === 1 || s === 2 ? "red" : ""} ${lit ? "gold" : ""}`}>
      <b>
        {face}
        {symbol}
      </b>
      <em>{r > 10 && r < 14 ? <Portrait rank={r} /> : symbol}</em>
      <b>
        {face}
        {symbol}
      </b>
    </i>
  );
}
const avatars: Record<string, string> = {
  Fox: "🦊",
  Owl: "🦉",
  Lion: "🦁",
  Turtle: "🐢",
  Monkey: "🐵",
};
export function Felt({ v }: { v: View }) {
  const pot = v.players.reduce((sum, p) => sum + p.paid, 0);
  const winning = v.players.flatMap((p) =>
    p.won && p.cards.length ? best([...p.cards, ...v.board]).cards : [],
  );

  return (
    <div class="mh-felt">
      <div class="mh-board">
        <strong>
          <i class="mh-stack" /> {v.settled ? "Paid" : "Pot"} {pot.toLocaleString("en-US")}
        </strong>
        <div class="mh-row">
          {[0, 1, 2, 3, 4].map((i) => {
            const id = v.board[i];
            return id === undefined ? (
              <i key={i} class="mh-slot" />
            ) : (
              <Card key={id + 100} id={id} lit={winning.includes(id)} />
            );
          })}
        </div>
        <small>
          {v.settled
            ? "Hand complete"
            : ["Pre-flop", "", "", "Flop", "Turn", "River"][v.board.length]}{" "}
          · 10 / 20
        </small>
      </div>
      {v.players.map((p, i) => {
        const spot = i;
        const show = v.settled && p.cards.length > 0;
        return (
          <div
            key={p.name}
            class={`mh-spot spot-${spot} ${p.folded ? "out" : ""} ${v.turn === i ? "active" : ""} ${p.won ? "won" : ""}`}
          >
            {p.won > 0 && <i class="mh-stack payout" />}
            {v.lastSeat === i && p.bet > 0 && !p.folded && !v.settled && (
              <i key={v.serial} class="mh-stack toss" />
            )}
            <div class="mh-tag">
              <b>
                {avatars[p.name]} {p.name} {i === v.dealer && <u>D</u>}
              </b>
              <strong>{p.chips.toLocaleString("en-US")}</strong>
              <small>
                {p.won
                  ? "+" + p.won
                  : p.last + (p.bet && !p.folded ? " " + p.bet : "") || "In play"}
              </small>
            </div>
            {!p.folded || p.last === "Fold" ? (
              <div class="mh-mini" key={v.hand}>
                {[0, 1].map((n) => (
                  <Card
                    key={n}
                    id={show ? p.cards[n] : undefined}
                    lit={show && winning.includes(p.cards[n] ?? -1)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
