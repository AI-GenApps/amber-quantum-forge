import { expect } from "bun:test";
import { credentials, event, parse, type Roster, root, support } from "@repo/duo-protocol/party";
import { random } from "../src/http";
import { keepWranglerActive } from "./wrangler";

async function until(test: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (test()) return;
    await Bun.sleep(20);
  }
  throw Error("Party condition timed out");
}
export async function verifyParty(origin: string) {
  const create = (version: string) =>
    fetch(origin + root, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ ...support, version }),
    });
  expect((await create("old")).status).toBe(400);
  const session = credentials.parse(await (await create(support.version)).json());
  const base = origin + root + "/" + session.room;
  const sockets: WebSocket[] = [];
  function connect(secret: string, invite?: string) {
    const ws = new WebSocket(base.replace("http", "ws") + "/signal", {
      headers: { Origin: origin },
    });
    sockets.push(ws);
    let state: Roster | undefined;
    ws.onopen = () => ws.send(JSON.stringify({ ...support, type: "auth", secret, invite }));
    ws.onmessage = (e) => {
      const msg = parse(event, e.data, 50000);
      if (msg?.type === "roster") state = msg;
    };
    return {
      ws,
      state: () => state,
      send: (type: string, id?: string) => ws.send(JSON.stringify({ type, id })),
    };
  }
  try {
    const idle = new WebSocket(base.replace("http", "ws") + "/signal?lifecycle=1", {
      headers: { Origin: origin },
    });
    sockets.push(idle);
    const timeout = new Promise<number>((resolve) => {
      idle.onclose = (e) => resolve(e.code);
    });
    const original = connect(session.secret);
    await until(() => original.state()?.members.length === 1);
    const credentialsForHost = () =>
      fetch(base + "/ice", {
        method: "POST",
        headers: {
          Origin: origin,
          Authorization: "Bearer " + session.secret,
          "Content-Type": "application/json",
        },
        body: "{}",
      });
    expect((await credentialsForHost()).status).toBe(403);
    const host = connect(session.secret);
    await until(() => original.ws.readyState === 3 && host.state()?.members[0]?.epoch === 2);
    expect(host.state()?.members[0]?.online).toBeTrue();
    const guests = Array.from({ length: 6 }, () => connect(random(), session.invite));
    await until(() => host.state()?.pending.length === 6);
    for (const p of host.state()?.pending ?? []) host.send("approve", p.id);
    await until(
      () =>
        host.state()?.members.length === 5 &&
        guests.filter((g) => g.ws.readyState === 3).length === 2,
    );
    expect(host.state()?.members[0]?.online).toBeTrue();
    expect(host.state()?.members.map((m) => m.seat)).toEqual([1, 2, 3, 4, 5]);
    expect((await credentialsForHost()).status).toBe(200);
    const removed = host.state()?.members[2]?.id;
    host.send("remove", removed);
    await until(() => host.state()?.members.length === 4);
    host.send("lock");
    await until(() => host.state()?.inviteUntil === 0);
    const old = connect(random(), session.invite);
    await until(() => old.ws.readyState === 3);
    expect(host.state()?.pending).toHaveLength(0);
    expect(await keepWranglerActive(origin, timeout)).toBe(4008);
  } finally {
    for (const ws of sockets) ws.close();
  }
}
