import { parse } from "@repo/duo-protocol/party";
import { alphabet, tvAction, viewAuth } from "@repo/duo-protocol/tv";
import { digest, type Env, fail, json, random } from "./http";
import type { Results } from "./results";
import { charge, info } from "./saved-delivery";
import type { SavedParty } from "./saved-party";
import { allowMember } from "./saved-sql";
import type { Saved } from "./saved-state";
import { frame } from "./tv-view";

export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => alphabet[n % alphabet.length]).join(
    "",
  );
export function pairing(ctx: DurableObjectState, code: string, now: number) {
  const kv = ctx.storage.kv;
  if (kv.get("pairing") !== undefined) return fail("limited", 429);
  const pair = new WebSocketPair();
  ctx.acceptWebSocket(pair[1]);
  const until = now + 180000;
  kv.put("pairing", until);
  ctx.waitUntil(ctx.storage.setAlarm(until));
  pair[1].send(JSON.stringify({ code, until }));
  return new Response(null, { status: 101, webSocket: pair[0] });
}
export function expire(ctx: DurableObjectState) {
  ctx.storage.kv.delete("pairing");
  for (const ws of ctx.getWebSockets()) if (ws.readyState === 1) ws.close(4008);
}
export async function claim(ctx: DurableObjectState, room: string) {
  const secret = random();
  const hash = await digest(secret);
  const ws = ctx.getWebSockets().find((ws) => ws.readyState === 1);
  const until = ctx.storage.kv.get<number>("pairing");
  if (!ws || !until || until <= Date.now()) return fail("expired", 410);
  ctx.storage.kv.put("pairing", 0);
  ws.send(JSON.stringify({ room, secret }));
  ws.close(1000);
  return json({ hash });
}
export async function control(
  req: Request,
  env: Env,
  storage: DurableObjectStorage,
  party: SavedParty,
) {
  const c = parse(tvAction, await req.text(), 1024);
  if (!c) return fail("invalid");
  const bearer = req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!bearer) return fail("forbidden", 403);
  const hash = await digest(bearer);
  let response = fail("forbidden", 403);
  const room = req.headers.get("X-Room")!;
  let member = "";
  const valid = await party.run((s, now) => {
    if ("check" in c) {
      if (s.tv?.hash === hash) response = json({ ok: true });
      return;
    }
    const m = s.members.find((m) => m.hash === hash);
    if (!m) return;
    if ("disconnect" in c) {
      if (s.tv?.id !== c.disconnect || (m.id !== s.ownerId && s.tv.by !== m.id)) return;
      delete s.tv;
      response = json({ ok: true });
      return "write";
    }
    if (
      !allowMember(storage.sql, m.id, "tv", now) ||
      !allowMember(storage.sql, "room", "tv", now)
    ) {
      response = fail("limited", 429);
      return;
    }
    if (s.tv?.id !== c.replace) {
      response = json({ replace: s.tv?.id }, 409);
      return;
    }
    member = m.id;
  });
  if (!valid) return fail("expired", 410);
  if (!member || !("code" in c) || !env.PARTIES) return response;
  const stub = env.PARTIES.get(env.PARTIES.idFromName("tv:" + c.code));
  const res = await stub.fetch("https://internal/claim", {
    method: "POST",
    headers: { "X-Room": room },
  });
  if (!res.ok) return fail("expired", 410);
  const grant = (await res.json()) as { hash: string };
  await party.run((s) => {
    if (s.tv?.id !== c.replace || !s.members.some((m) => m.id === member)) return;
    s.tv = { id: random(), hash: grant.hash, by: member };
    response = json({ ok: true });
    return "write";
  });
  return response;
}
export async function viewer(
  party: SavedParty,
  ws: WebSocket,
  raw: string | ArrayBuffer,
  db: Results,
) {
  const meta = info(ws);
  if (meta.viewer) {
    if (!charge(ws, meta, false)) {
      ws.close(4003);
      return true;
    }
    if (raw === "leave") {
      await party.run((s) => {
        if (s.tv?.id === meta.viewer) {
          delete s.tv;
          return "write";
        }
      });
      return true;
    }
    if (raw === "ping" && ws.readyState === 1) ws.send("pong");
    else ws.close(4003);
    return true;
  }
  if (!meta.until) return false;
  const auth = parse(viewAuth, raw);
  if (!auth) return false;
  const hash = await digest(auth.secret);
  await party.run((s: Saved, now, after) => {
    if (ws.readyState !== 1 || !info(ws).until) return;
    if (s.tv?.hash !== hash || meta.until <= now) {
      after(() => ws.close(4001));
      return;
    }
    after(() => {
      ws.serializeAttachment({ ...meta, viewer: s.tv?.id, until: 0 });
      ws.send(JSON.stringify(frame(s, db, now)));
    });
    return undefined;
  });
  return true;
}
