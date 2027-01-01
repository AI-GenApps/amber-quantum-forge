import { fill } from "../../i18n";
import { Card } from "../../kits/card/Card";
import type { EightsView } from "./display";
import { text } from "./messages";
import "./piles.css";
export function Piles({ view: v }: { view: EightsView }) {
  return (
    <div class="ce-piles">
      <div>
        <Card id={v.top} />
        <b>{text.topCard}</b>
      </div>
      <div class="ce-suit" data-suit={v.suit}>
        <strong>{"♠♥♦♣"[v.suit]}</strong>
        <b>{text.suits[v.suit]}</b>
      </div>
      <div>
        <Card />
        <b>{fill(text.stock, { count: v.stock })}</b>
      </div>
    </div>
  );
}
