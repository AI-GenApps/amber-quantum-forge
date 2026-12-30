import { rank, suit } from "@web-games/two-player-core/kits/card";
import "./cards.css";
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
