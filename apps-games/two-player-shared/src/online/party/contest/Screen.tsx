import { playerName } from "../Bars";
import type { Session } from "../session";
import { Bowl } from "./Bowl";
import { Darts } from "./Darts";
import { Dice } from "./Dice";
import { detail, type PlayProps, points, recent } from "./display";
import "./contest.css";
export function Screen({ session: s, view: v, seq }: PlayProps & { session: Session }) {
  const actor = s.players.find((m) => m.seat === v.turn);
  const mine = actor?.id === s.roster?.you;
  const name = (seat: number) =>
    seat === s.me?.seat
      ? "You"
      : (playerName({
          seat,
          profile: s.group.summary.cards.find((c) => c.seat === seat)?.profile,
        }) ?? "Player " + seat);
  const can =
    mine && actor?.online === true && !s.retrying && !s.error && s.roster?.phase === "playing";
  const props = { seq, ...(can ? { send: (a: unknown) => s.move(a) } : {}) };
  const message = !actor
    ? "Game over"
    : !actor.online
      ? "Waiting for " + name(actor.seat)
      : mine
        ? "Your turn"
        : name(actor.seat) + "’s turn";
  return (
    <div class="online-board contest" data-game={v.game} data-turn={v.turn} data-acting={can}>
      <div class="contest-totals">
        {v.rows.map((r) => (
          <div key={r.seat} data-current={r.seat === v.turn}>
            <span>{name(r.seat)}</span>
            {s.players.some((m) => m.seat === r.seat && !m.online) && <small>Away</small>}
            <b>{points(r)}</b>
          </div>
        ))}
      </div>
      <strong role="status">
        <span>{message}</span> · {detail(v)}
      </strong>
      {v.game === "dice-sheet" ? (
        <Dice view={v} {...props} />
      ) : (
        <>
          {v.game === "dart-board" ? <Darts view={v} {...props} /> : <Bowl view={v} {...props} />}
          {can && (
            <b>{v.game === "dart-board" ? "Drag to aim · Release to throw" : "Swipe up to bowl"}</b>
          )}
        </>
      )}
      <small>{recent(v, name)}</small>
    </div>
  );
}
