import { roster } from "@repo/duo-protocol/party";
import { rosterFor, type State } from "./party-state";

type Info = {
  profiles?: boolean;
  introducing?: boolean;
  lifecycle?: boolean;
  id?: string;
  until: number;
  start: number;
  count: number;
};
export const info = (ws: WebSocket): Info => ws.deserializeAttachment();
export function initialize(ws: WebSocket, req: Request) {
  const params = new URL(req.url).searchParams;
  ws.serializeAttachment({
    profiles: params.get("profiles") === "1",
    lifecycle: params.get("lifecycle") === "1",
    until: Date.now() + 5000,
    start: Date.now(),
    count: 0,
  });
}
export function publish(s: State, sockets: WebSocket[], timers: number[], broadcast: boolean) {
  const coordinated = s.members.every((m) => {
    const peer = sockets.find((ws) => ws.readyState === 1 && info(ws).id === m.id);
    return peer && info(peer).lifecycle;
  });
  for (const ws of sockets) {
    if (ws.readyState !== 1) continue;
    const { id, until, lifecycle, profiles } = info(ws);
    if (!id) {
      if (until <= Date.now()) ws.close(4008);
      else timers.push(until);
    } else if (s.members.some((m) => m.id === id)) {
      if (broadcast) {
        const state = rosterFor(s, id, lifecycle, profiles);
        if (lifecycle) state.coordinated = coordinated;
        ws.send(JSON.stringify(roster.parse(state)));
      }
    } else if (!s.pending.some((p) => p.id === id)) ws.close(4003);
  }
}
