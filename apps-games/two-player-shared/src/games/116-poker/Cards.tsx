import { best, type View } from "@web-games/two-player-core/games/116-poker";
import { fill } from "../../i18n";
import { number } from "../../i18n/format";
import { Card } from "../../kits/card/Card";
import { text } from "./messages";
import { playerName } from "./names";

const avatars: Record<string, string> = {
  Fox: "🦊",
  Owl: "🦉",
  Lion: "🦁",
  Turtle: "🐢",
  Monkey: "🐵",
};
const action = (last: string, bet: number): string => {
  const word = (text.last as Readonly<Record<string, string>>)[last] ?? last;
  if (!bet) return word || text.inPlay;
  return fill(text.lastAmount, { action: word, amount: bet });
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
          <i class="mh-stack" /> {v.settled ? text.paid : text.pot} {number(pot)}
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
            ? text.handComplete
            : [text.preflop, "", "", text.flop, text.turn, text.river][v.board.length]}{" "}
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
                {avatars[p.name]} {playerName(p.name)} {i === v.dealer && <u>{text.dealerMark}</u>}
              </b>
              <strong>{number(p.chips)}</strong>
              <small>{p.won ? "+" + p.won : action(p.last, p.folded ? 0 : p.bet)}</small>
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
