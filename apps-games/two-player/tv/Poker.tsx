import type { TvFrame } from "@repo/duo-protocol/tv";
import type { ComponentChildren } from "preact";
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
  if (p.won) return "Won " + p.won;
  switch (p.last) {
    case "Fold":
      return "Folded";
    case "Raise":
      return "Raised to " + p.stake;
    case "Call":
      return "Called";
    case "Check":
      return "Checked";
    case "Bet":
      return "Bet " + p.stake;
    case "SB":
      return "Small blind " + p.stake;
    case "BB":
      return "Big blind " + p.stake;
    case "All in":
      return "All in";
    default:
      return "In hand";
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
    ? "Showdown"
    : t.players.some((p) => p.won)
      ? "Hand over"
      : ["Preflop", "", "", "Flop", "Turn", "River"][t.community.length];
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
          {p.seat === t.dealer && <b title="Dealer">D</b>}
        </span>
        <div>
          <b class="tv-cut">{m?.name ?? "Former player"}</b>
          <span>{p.chips} chips</span>
          <strong>{turn ? (m?.online ? "To play" : "Reconnecting…") : activity(p)}</strong>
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
            {p.reveal && <b>{p.reveal.label}</b>}
          </div>
        )}
      </div>
    );
  };
  return (
    <div class="tv-split tv-poker" data-game="poker">
      <header>
        <b>Poker · {f.paused ? "Paused" : street}</b>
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
        <b>Pot {t.pot}</b>
      </div>
      <div class="tv-seats">{t.players.slice(split).reverse().map(seat)}</div>
    </div>
  );
}
