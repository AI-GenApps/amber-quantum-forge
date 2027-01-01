import { fill } from "../i18n";
import { plural } from "../i18n/format";
import { roomPath } from "../shell/browser";
import { seatText } from "../shell/messages/seats";
import { useServices } from "../shell/services";
import type { Lobby } from "./lobby";
import { onlineText } from "./messages/online";
import { onlineNames } from "./names";
import { Identity } from "./Options";
export function Roster({ room: l }: { room: Lobby }) {
  const { games } = useServices();
  const { me, friend, standings: s } = l.room;
  const host = l.host ? me : friend;
  const guest = l.host ? friend : me;
  if (!host || !guest) return null;
  const names = onlineNames(
    l.host ? "p1" : "p2",
    friend?.name === "Player" ? undefined : friend?.name,
  );
  const seatName = (s: keyof typeof names) => names[s];
  return (
    <section class="phone-roster" aria-label={onlineText.roomPlayers}>
      <small>
        <Identity player={host} /> · {l.host ? onlineText.hostYou : onlineText.host}
      </small>
      <small>
        <Identity player={guest} /> {l.host ? "" : onlineText.you}
      </small>
      <details
        data-standings=""
        open={location.pathname === "/multiplayer/standings"}
        onToggle={(e) => roomPath(e.currentTarget.open ? "/standings" : "/lobby")}
      >
        <summary>{fill(onlineText.roomScores, { p1: s.p1, p2: s.p2 })}</summary>
        <p>
          {seatName("p1")} · {plural(onlineText.wins, s.p1)} · {plural(onlineText.losses, s.p2)}
        </p>
        <p>
          {seatName("p2")} · {plural(onlineText.wins, s.p2)} · {plural(onlineText.losses, s.p1)}
        </p>
        <p>
          {plural(onlineText.draws, s.draws)} ·{" "}
          {s.streak
            ? fill(onlineText.streak, {
                name: seatName(s.streak > 0 ? "p1" : "p2"),
                n: Math.abs(s.streak),
              })
            : onlineText.noStreak}
        </p>
        <h3>{onlineText.recentResults}</h3>
        {!s.recent.length && <p>{onlineText.finishToSee}</p>}
        {s.recent.map((r, i) => (
          <p key={s.p1 + s.p2 + s.draws - i}>
            {games.find((g) => g.slug === r.game)?.name} ·{" "}
            {r.winner === "draw"
              ? seatText.draw
              : fill(onlineText.nameWon, { name: seatName(r.winner) })}
          </p>
        ))}
      </details>
    </section>
  );
}
