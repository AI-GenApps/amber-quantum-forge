import { expect } from "bun:test";
import { credentials, root } from "@repo/duo-protocol/party";
import {
  type LobbyData,
  type SavedEvent,
  type SavedRoster,
  savedEvent,
  savedSupport,
} from "@repo/duo-protocol/saved-party";
import { random } from "../src/http";

async function until(check: () => boolean) {
  for (let i = 0; i < 350; i++) {
    if (check()) return;
    await Bun.sleep(20);
  }
  throw Error("Saved room condition timed out");
}
export async function verifySaved(origin: string) {
  const session = credentials.parse(
    await (
      await fetch(origin + root, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify(savedSupport),
      })
    ).json(),
  );
  const base = `${origin.replace("http", "ws")}${root}/${session.room}/signal?version=party-3`;
  const sockets: WebSocket[] = [];
  function connect(secret: string, invite?: string) {
    const ws = new WebSocket(base, { headers: { Origin: origin } });
    sockets.push(ws);
    let roster: SavedRoster;
    let lobby: LobbyData;
    const events: SavedEvent[] = [];
    const send = (command: unknown) => ws.send(JSON.stringify(command));
    ws.onopen = () =>
      send({
        ...savedSupport,
        type: "auth",
        secret,
        invite,
        profile: { name: "Player", avatar: "★", color: "gold" },
      });
    ws.onmessage = (e) => {
      const event = savedEvent.parse(JSON.parse(e.data));
      events.push(event);
      if (event.type === "roster") roster = event;
      if (event.type === "standings") lobby = event;
    };
    return {
      ws,
      send,
      events,
      get roster() {
        return roster;
      },
      get lobby() {
        return lobby;
      },
      command(type: string, extra = {}) {
        send({ type, revision: roster.revision, generation: roster.generation, ...extra });
      },
    };
  }
  try {
    const idle = new WebSocket(base, { headers: { Origin: origin } });
    sockets.push(idle);
    let closed = 0;
    idle.onclose = (e) => {
      closed = e.code;
    };
    const original = connect(session.secret);
    await until(() => !!original.lobby);
    const host = connect(session.secret);
    await until(() => original.ws.readyState === 3 && !!host.lobby);
    const key = random(),
      guest = connect(key, session.invite);
    await until(() => host.roster.pending.length === 1);
    expect(host.roster.pending[0]?.profile).toEqual({ name: "Player", avatar: "★", color: "gold" });
    host.send({ type: "approve", id: host.roster.pending[0]?.id });
    await until(() => !!guest.lobby && host.roster.members.length === 2);
    guest.send({ type: "deleteRoom", revision: guest.roster.revision, requestId: random() });
    guest.send({ type: "resync" });
    const game = "tic-tac-toe";
    host.command("select", { game });
    await until(() => guest.roster.selected === game && host.roster.selected === game);
    for (const p of [host, guest])
      p.send({ type: "pairReady", revision: p.roster.revision, game, afterMatchId: null });
    await until(() => !!host.roster.matchId && !!guest.roster.matchId);
    const finish = {
      type: "finish",
      game,
      matchId: host.roster.matchId,
      winnerId: guest.roster.you,
    };
    guest.send(finish);
    await until(() => host.lobby.recent[0]?.source === "unconfirmed");
    host.send(finish);
    await until(() => guest.lobby.headToHead?.wins[1] === 1);
    host.send(finish);
    guest.send({ type: "history", scope: "room", requestId: random() });
    await until(() => guest.events.some((e) => e.type === "historyPage" && e.results.length === 1));
    expect(guest.lobby.sequence).toBe(guest.roster.sequence);
    host.command("reset");
    await until(() => host.roster.phase === "lobby");
    host.command("select", { game: "poker" });
    await until(() => guest.roster.selected === "poker" && host.roster.selected === "poker");
    for (const p of [host, guest]) p.command("ready");
    await until(() => host.roster.members.every((m) => m.ready));
    host.command("start");
    await until(() => !!host.roster.table && !!guest.roster.table);
    for (const p of [host, guest]) p.command("ack");
    await until(() => host.roster.phase === "playing");
    const before = guest.roster.table;
    guest.ws.close();
    await until(() => !host.roster.members[1]?.online);
    const back = connect(key);
    await until(() => !!back.roster?.table);
    expect(back.roster.table).toEqual(before);
    host.send({ type: "leaveRoom", revision: host.roster.revision, requestId: random() });
    await until(
      () => back.roster.ownerId === back.roster.you && host.events.some((e) => e.type === "left"),
    );
    expect(back.roster.table).toBeUndefined();
    expect(back.roster.members[0]?.seat).toBe(1);
    const removed = connect(session.secret, session.invite);
    await until(() => removed.ws.readyState === 3);
    expect(removed.events).toEqual([]);
    await until(() => closed === 4008);
    back.send({ type: "deleteRoom", revision: back.roster.revision, requestId: random() });
    await until(() => back.events.some((e) => e.type === "deleted") && back.ws.readyState === 3);
    const deleted = connect(key);
    await until(() => deleted.ws.readyState === 3);
    expect(deleted.events).toEqual([]);
  } finally {
    for (const ws of sockets) ws.close();
  }
}
