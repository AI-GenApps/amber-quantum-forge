import type { TvFrame } from "@repo/duo-protocol/tv";
import type { ComponentChildren } from "preact";
import { fill } from "../../two-player-shared/src/i18n";
import { plural } from "../../two-player-shared/src/i18n/format";
import { tvText } from "../../two-player-shared/src/messages/tv";
import "./poker.css";

type Table = NonNullable<TvFrame["poker"]>;
function Card({ value: c }: { value: number | undefined }) {
  if (c === undefined) return <span class="tv-slot" />;
  return (
    <b class="tv-face" data-red={c >= 13 && c < 39}>
      {["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"][c % 13]}
      <span>{"♠♥♦♣"[Math.floor(c / 13)]}</span>
    </b>
  );
}
function activity(p: Table["players"][number]) {
  if (p.won) return fill(tvText.won, { n: p.won });
  switch (p.last) {
    case "Fold":
      return tvText.folded;
    case "Raise":
      return fill(tvText.raisedTo, { n: p.stake });
    case "Call":
      return tvText.calledBet;
    case "Check":
      return tvText.checked;
    case "Bet":
      return fill(tvText.bet, { n: p.stake });
    case "SB":
      return fill(tvText.smallBlind, { n: p.stake });
    case "BB":
      return fill(tvText.bigBlind, { n: p.stake });
    case "All in":
      return tvText.allIn;
    default:
      return tvText.inHand;
  }
}
export function Poker({
  table: t,
  frame: f,
  children,
}: {
  table: Table;
  frame: TvFrame;
  children: ComponentChildren;
}) {
  const street = t.players.some((p) => p.reveal)
    ? tvText.showdown
    : t.players.some((p) => p.won)
      ? tvText.handOver
      : [tvText.preflop, "", "", tvText.flop, tvText.turn, tvText.river][t.community.length];
  const split = Math.ceil(t.players.length / 2);
  const seat = (p: Table["players"][number]) => {
    const current = f.live ? p.seat : f.last?.players[t.players.indexOf(p)];
    const m = f.members.find((m) => m.seat === current);
    const turn = p.seat === f.turn;
    return (
      <div
        key={p.seat}
        class={"tv-card tv-seat" + (turn || p.won ? " tv-yellow" : "")}
        data-fold={p.last === "Fold"}
        data-turn={turn}
      >
        <span class="tv-avatar" data-seat={p.seat}>
          {Array.from(m?.name ?? "?")[0]}
          {p.seat === t.dealer && <b title={tvText.dealer}>{tvText.dealerMark}</b>}
        </span>
        <div>
          <b class="tv-cut">{m?.name ?? tvText.formerPlayer}</b>
          <span>{plural(tvText.chips, p.chips)}</span>
          <strong>{turn ? (m?.online ? tvText.toPlay : tvText.reconnecting) : activity(p)}</strong>
        </div>
        {p.last !== "Fold" && (
          <div class="tv-pocket" data-open={!!p.reveal}>
            {p.reveal ? (
              p.reveal.pair.map((c) => <Card value={c} />)
            ) : (
              <>
                <i />
                <i />
              </>
            )}
            {p.reveal && <b>{tvText.hands[p.reveal.label]}</b>}
          </div>
        )}
      </div>
    );
  };
  return (
    <div class="tv-split tv-poker" data-game="poker">
      <header>
        <b>{fill(tvText.pokerTitle, { street: f.paused ? tvText.paused : street! })}</b>
        <span class="tv-cut">{f.title}</span>
        {children}
      </header>
      <div class="tv-felt" />
      <div class="tv-seats">{t.players.slice(0, split).map(seat)}</div>
      <div class="tv-middle">
        <div>
          {[0, 1, 2, 3, 4].map((i) => (
            <Card value={t.community[i]} />
          ))}
        </div>
        <b>{fill(tvText.pot, { n: t.pot })}</b>
      </div>
      <div class="tv-seats">{t.players.slice(split).reverse().map(seat)}</div>
    </div>
  );
}
