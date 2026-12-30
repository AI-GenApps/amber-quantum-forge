import { Card } from "../../kits/card/Card";
import { type EightsView, suits } from "./display";
import "./piles.css";
export function Piles({ view: v }: { view: EightsView }) {
  return (
    <div class="ce-piles">
      <div>
        <Card id={v.top} />
        <b>Top card</b>
      </div>
      <div class="ce-suit" data-suit={v.suit}>
        <strong>{"♠♥♦♣"[v.suit]}</strong>
        <b>{suits[v.suit]}</b>
      </div>
      <div>
        <Card />
        <b>Draw · {v.stock}</b>
      </div>
    </div>
  );
}
