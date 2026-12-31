import {
  event,
  parse,
  root,
  type SavedEvent,
  savedEvent,
  savedSupport,
  support,
} from "@repo/duo-protocol/party";
import { publicOrigin } from "../origin";
import { unreadableMessage } from "../release";
import { loadProfile } from "../room";

export function openRoom(
  room: string,
  secret: string,
  invite: string | undefined,
  receive: (ws: WebSocket, msg: NonNullable<ReturnType<typeof event.parse>> | SavedEvent) => void,
  closed: (ws: WebSocket, code: number) => void,
  modern = false,
  resumePermit?: string,
  durable?: boolean,
) {
  const ws = new WebSocket(
    publicOrigin().replace(/^http/, "ws") +
      root +
      "/" +
      room +
      "/signal?lifecycle=1&profiles=1" +
      (modern ? "&version=party-4" : ""),
  );
  let done = false;
  const finish = (code: number) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    closed(ws, code);
  };
  const timer = window.setTimeout(() => {
    finish(0);
    ws.close();
  }, 10000);
  ws.onopen = () => {
    if (!done)
      ws.send(
        JSON.stringify({
          type: "auth",
          ...(modern
            ? { ...savedSupport, resumePermit, durable, profile: loadProfile() }
            : support),
          secret,
          invite,
        }),
      );
  };
  ws.onmessage = (e) => {
    if (done) return;
    const msg = modern ? parse(savedEvent, e.data, 50000) : parse(event, e.data, 50000);
    if (!msg) {
      if (unreadableMessage(e.data)) {
        done = true;
        clearTimeout(timer);
      } else finish(4003);
      ws.close();
      return;
    }
    if (msg.type === "roster" || msg.type === "pending") clearTimeout(timer);
    if (msg.type === "pending" && msg.introduce)
      ws.send(JSON.stringify({ type: "introduce", profile: loadProfile() }));
    receive(ws, msg);
  };
  ws.onclose = (e) => finish(e.code);
  return ws;
}
