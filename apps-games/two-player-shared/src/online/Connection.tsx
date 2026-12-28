import { effectiveReducedMotion, useServices } from "../shell/services";
import { Board } from "./Board";
import type { Lobby } from "./lobby";
import { Roster } from "./Roster";

export function ConnectionNotice({ text, ended = false }: { text: string; ended?: boolean }) {
  const services = useServices();
  return (
    <div
      class="connection-notice"
      role={ended ? "alert" : "status"}
      data-pulse={!ended && !effectiveReducedMotion(services, services.settings.get())}
    >
      {text}
    </div>
  );
}

export function Interrupted({ room }: { room: Lobby }) {
  return (
    <>
      <ConnectionNotice
        text={room.error || "Reconnecting with your friend…"}
        ended={!!room.error}
      />
      {room.match ? (
        <>
          <details class="connection-scores">
            <summary>Players and scores</summary>
            <Roster room={room} />
          </details>
          <Board match={room.match} frozen />
        </>
      ) : (
        <Roster room={room} />
      )}
    </>
  );
}
