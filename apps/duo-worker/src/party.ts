import { DurableObject } from "cloudflare:workers";
import { auth, command, createParty, manifest, parse, roster } from "@repo/duo-protocol/party";
import { digest, type Env, fail, json, random } from "./http";
import { ice } from "./ice";
import { member, prune, reset, rosterFor, type State } from "./party-state";

type Info = { id?: string; until: number; start: number; count: number };
const info = (ws: WebSocket): Info => ws.deserializeAttachment();
export class Party extends DurableObject<Env> {
  private load() {
    const s = this.ctx.storage.kv.get<State>("party");
    if (s && prune(s, Date.now())) return s;
  }
  private peer(id: string) {
    return this.ctx.getWebSockets().find((ws) => ws.readyState === 1 && info(ws).id === id);
  }
  private async save(s: State, broadcast = true) {
    const timers = [
      s.expires,
      s.deadline,
      s.inviteUntil,
      ...s.members.map((m) => m.until),
      ...s.pending.map((p) => p.until),
    ];
    this.ctx.storage.kv.put("party", s);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== 1) continue;
      const { id, until } = info(ws);
      if (!id) {
        if (until <= Date.now()) ws.close(4003);
        else timers.push(until);
      } else if (s.members.some((m) => m.id === id)) {
        if (broadcast) ws.send(JSON.stringify(roster.parse(rosterFor(s, id))));
      } else if (!s.pending.some((p) => p.id === id)) ws.close(4003);
    }
    await this.ctx.storage.setAlarm(Math.min(...timers.filter(Boolean)));
  }
  private async end() {
    for (const ws of this.ctx.getWebSockets()) if (ws.readyState === 1) ws.close(4001);
    await this.ctx.storage.deleteAll();
  }
  async alarm() {
    const s = this.load();
    return s ? this.save(s) : this.end();
  }
  async fetch(req: Request) {
    const path = new URL(req.url).pathname;
    if (path.endsWith("/parties")) {
      if (!parse(createParty, await req.text(), 1024)) return fail("incompatible");
      const secret = random(),
        invite = random();
      const host = member(await digest(secret), 1);
      await this.save({
        members: [host],
        pending: [],
        invite: await digest(invite),
        inviteUntil: Date.now() + 120000,
        expires: Date.now() + 7200000,
        phase: "lobby",
        revision: 1,
        generation: 0,
        deadline: 0,
        limit: this.env.PARTY_MAX ?? 2,
      });
      return json({ room: req.headers.get("X-Room"), secret, invite });
    }
    if (path.endsWith("/ice")) {
      await req.text();
      const hash = await digest(
        req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? "",
      );
      const s = this.load();
      const m = s?.members.find((m) => m.hash === hash && !m.until);
      if (!s || !m || s.members.length < 2) return fail("forbidden", 403);
      if (++m.ice > 8) return fail("limited", 429);
      await this.save(s, false);
      return ice(this.env);
    }
    const s = this.load();
    if (!s) return fail("expired", 410);
    if (this.ctx.getWebSockets().length >= 16) return fail("limited", 429);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ until: Date.now() + 5000, start: Date.now(), count: 0 });
    await this.save(s, false);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const meta = info(ws);
    if (Date.now() - meta.start >= 10000) {
      meta.start = Date.now();
      meta.count = 0;
    }
    if (++meta.count > 60) return ws.close(4003);
    ws.serializeAttachment(meta);
    if (!meta.id) {
      const a = parse(auth, raw);
      if (!a || meta.until <= Date.now()) return ws.close(4003);
      const hash = await digest(a.secret);
      const invite = a.invite ? await digest(a.invite) : null;
      const s = this.load();
      if (!s || info(ws).id || ws.readyState !== 1) return ws.close(4003);
      const m = s.members.find((m) => m.hash === hash);
      if (m) {
        if (!m.until || this.peer(m.id)) return ws.close(4003);
        m.until = 0;
        m.epoch++;
        if (m.seat === 1) for (const guest of s.members.slice(1)) guest.epoch++;
        meta.id = m.id;
      } else {
        if (!s.inviteUntil || invite !== s.invite) return ws.close(4003);
        if (s.members.length >= s.limit || s.pending.length >= 8) return ws.close(4002);
        let p = s.pending.find((p) => p.hash === hash);
        if (p && this.peer(p.id)) return ws.close(4003);
        if (!p) {
          let code: string;
          do {
            code = random().slice(0, 8);
            code = String((Number.parseInt(code, 16) % 9000) + 1000);
          } while (s.pending.some((p) => p.code === code));
          const waiting = s.phase !== "lobby" || (!!s.selected && s.selected !== manifest.game);
          p = { id: random(), code, hash, waiting, until: waiting ? s.expires : s.inviteUntil };
          s.pending.push(p);
        }
        meta.id = p.id;
        ws.send(
          JSON.stringify({
            type: "pending",
            code: p.code,
            waiting: !!p.waiting,
          }),
        );
      }
      ws.serializeAttachment(meta);
      return this.save(s);
    }
    const c = parse(command, raw, 50000);
    if (!c) return ws.close(4003);
    const invite = c.type === "rotate" ? random() : "";
    const hash = invite ? await digest(invite) : "";
    const s = this.load();
    if (!s) return this.end();
    const m = s.members.find((m) => m.id === meta.id);
    if (!m || this.peer(m.id) !== ws) return ws.close(4003);
    const host = m.seat === 1;
    if (c.type === "signal") {
      const target = s.members.find((t) => t.id === c.peer);
      if (
        !target ||
        target.until ||
        host === (target.seat === 1) ||
        host !== (c.kind === "offer") ||
        c.epoch !== (host ? target : m).epoch
      )
        return;
      this.peer(target.id)?.send(JSON.stringify({ ...c, peer: m.id }));
      return;
    }
    if (c.type === "select" || c.type === "suggest") {
      if (
        s.phase !== "lobby" ||
        c.revision !== s.revision ||
        c.generation !== s.generation ||
        (c.game !== manifest.game && s.members.length !== 2)
      )
        return;
      if (host && c.type === "select" && !s.selected) {
        s.selected = c.game;
        reset(s);
      } else if (!host && c.type === "suggest" && !s.selected && s.suggestion !== c.game)
        s.suggestion = c.game;
      else return;
    } else if (c.type === "leave") {
      if (host) return this.end();
      s.members = s.members.filter((t) => t.id !== m.id);
      reset(s);
    } else if (
      c.type === "pause" &&
      c.generation === s.generation &&
      c.revision === s.revision &&
      s.phase === "playing"
    )
      reset(s, "paused");
    else if (
      host &&
      c.type === "result" &&
      s.phase === "playing" &&
      c.generation === s.generation &&
      c.revision === s.revision
    )
      reset(s, "result");
    else if (c.type === "reset" && (host || (s.selected && s.selected !== manifest.game))) {
      s.selected = null;
      reset(s);
    } else if ("revision" in c && c.revision === s.revision && c.generation === s.generation) {
      if (
        s.selected === manifest.game &&
        c.type === "ready" &&
        ["lobby", "paused", "result"].includes(s.phase)
      )
        m.ready = true;
      if (
        c.type === "start" &&
        s.selected === manifest.game &&
        host &&
        ["lobby", "paused", "result"].includes(s.phase) &&
        s.members.length >= 2 &&
        s.members.every((t) => t.ready && !t.until)
      ) {
        if (s.phase !== "paused") s.generation++;
        for (const p of s.pending) {
          p.waiting = true;
          p.until = s.expires;
        }
        s.phase = "starting";
        s.deadline = Date.now() + 10000;
      }
      if (c.type === "ack" && s.phase === "starting") {
        m.ack = true;
        if (s.members.every((t) => t.ack && !t.until)) {
          s.phase = "playing";
          s.deadline = 0;
        }
      }
    } else if (host) {
      if (c.type === "rotate" || c.type === "lock") {
        s.pending = [];
        s.invite = hash;
        s.inviteUntil = invite ? Date.now() + 120000 : 0;
        if (invite) ws.send(JSON.stringify({ type: "invite", invite }));
      }
      if (c.type === "approve" || c.type === "deny") {
        if (
          c.type === "approve" &&
          (s.phase !== "lobby" || (s.selected && s.selected !== manifest.game))
        )
          return;
        const p = s.pending.find((t) => t.id === c.id);
        s.pending = s.pending.filter((t) => t.id !== c.id);
        const seat = [2, 3, 4, 5].find((i) => !s.members.some((t) => t.seat === i));
        if (c.type === "approve" && p && seat && this.peer(p.id) && s.members.length < s.limit) {
          const guest = member(p.hash, seat, p.id);
          guest.epoch = 1;
          guest.until = 0;
          s.members.push(guest);
          s.members.sort((a, b) => a.seat - b.seat);
          reset(s);
          if (s.members.length === s.limit) s.pending = [];
        }
      }
      if (c.type === "remove" && c.id !== m.id && s.members.some((t) => t.id === c.id)) {
        s.inviteUntil = 0;
        s.pending = [];
        s.selected = null;
        s.members = s.members.filter((t) => t.id !== c.id);
        reset(s);
      }
    }
    await this.save(s);
  }
  async webSocketClose(ws: WebSocket) {
    const s = this.load();
    const id = info(ws).id;
    if (!s || !id) return;
    const m = s.members.find((t) => t.id === id);
    if (!m) {
      s.pending = s.pending.filter((p) => p.id !== id);
      return this.save(s);
    }
    if (m.until || this.peer(id)) return;
    m.until = Date.now() + 30000;
    reset(s, s.phase === "playing" || s.phase === "paused" ? "paused" : "lobby");
    await this.save(s);
  }
}
