import { roomPath } from "../shell/browser";
import { useServices } from "../shell/services";
import type { Lobby } from "./lobby";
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
    <section class="phone-roster" aria-label="Room players">
      <small>
        <Identity player={host} /> · Host {l.host ? "(you)" : ""}
      </small>
      <small>
        <Identity player={guest} /> {l.host ? "" : "(you)"}
      </small>
      <details
        data-standings=""
        open={location.pathname === "/multiplayer/standings"}
        onToggle={(e) => roomPath(e.currentTarget.open ? "/standings" : "/lobby")}
      >
        <summary>
          Room scores · {s.p1} – {s.p2}
        </summary>
        <p>
          {seatName("p1")} · {s.p1} wins · {s.p2} losses
        </p>
        <p>
          {seatName("p2")} · {s.p2} wins · {s.p1} losses
        </p>
        <p>
          {s.draws} draws ·{" "}
          {s.streak
            ? seatName(s.streak > 0 ? "p1" : "p2") + " streak " + Math.abs(s.streak)
            : "No streak"}
        </p>
        <h3>Recent results</h3>
        {!s.recent.length && <p>Finish a match to see results here.</p>}
        {s.recent.map((r, i) => (
          <p key={s.p1 + s.p2 + s.draws - i}>
            {games.find((g) => g.slug === r.game)?.name} ·{" "}
            {r.winner === "draw" ? "Draw" : seatName(r.winner) + " won"}
          </p>
        ))}
      </details>
    </section>
  );
}
