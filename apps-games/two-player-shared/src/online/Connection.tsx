import { effectiveReducedMotion, useServices } from "../shell/services";
import type { Lobby } from "./lobby";
import { onlineText } from "./messages/online";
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
      <ConnectionNotice text={room.error || onlineText.reconnectingFriend} ended={!!room.error} />
      <Roster room={room} />
    </>
  );
}
