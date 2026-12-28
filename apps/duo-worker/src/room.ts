import { DurableObject } from "cloudflare:workers";
import { create, decode, type Game, join, type Seat, signal, token } from "@repo/duo-protocol";
import { digest, type Env, fail, games, json, random } from "./http";
import { ice } from "./ice";

interface Player {
  hash: string;
  ticket?: { hash: string; expires: number };
  ice: number;
  generation: number;
}
interface State {
  game: Game | null;
  expires: number;
  emptyUntil?: number;
  invite?: string;
  p1: Player;
  p2?: Player;
}
interface SocketInfo {
  until: number;
  seat?: Seat;
  generation: number;
  start: number;
  count: number;
  candidates: number;
}
const info = (ws: WebSocket): SocketInfo => ws.deserializeAttachment();
const player = (hash: string): Player => ({ hash, ice: 0, generation: 0 });
export class Room extends DurableObject<Env> {
  private load() {
    const state = this.ctx.storage.kv.get<State>("room");
    if (state && Math.min(state.expires, state.emptyUntil ?? Infinity) > Date.now()) return state;
  }
  private active(seat: Seat, state: State) {
    return this.ctx
      .getWebSockets()
      .find(
        (ws) =>
          info(ws).seat === seat &&
          info(ws).generation === state[seat]?.generation &&
          ws.readyState === 1,
      );
  }
  private async save(state: State) {
    this.ctx.storage.kv.put("room", state);
    const timers = this.ctx
      .getWebSockets()
      .filter((ws) => ws.readyState === 1 && !info(ws).seat)
      .map((ws) => info(ws).until);
    await this.ctx.storage.setAlarm(
      Math.min(state.expires, state.emptyUntil ?? Infinity, ...timers),
    );
  }
  private async closeRoom() {
    for (const ws of this.ctx.getWebSockets()) ws.close(1000, "left");
    await this.ctx.storage.deleteAll();
  }
  async alarm() {
    const state = this.load();
    if (!state) return this.closeRoom();
    for (const ws of this.ctx.getWebSockets())
      if (!info(ws).seat && info(ws).until <= Date.now()) ws.close(1008);
    await this.save(state);
  }
  async fetch(req: Request) {
    const room = req.headers.get("X-Room");
    const route = new URL(req.url).pathname.split("/").pop();
    const raw = req.method === "POST" ? await req.text() : "";
    const secret = random();
    const hash = await digest(secret);
    if (route === "rooms") {
      const data = decode(create, raw);
      if (!data) return fail("incompatible");
      if (data.game === null ? !games(this.env).length : !games(this.env).includes(data.game))
        return fail("closed", 403);
      const invite = random(),
        expires = Date.now() + 120000;
      await this.save({ game: data.game, expires, invite: await digest(invite), p1: player(hash) });
      return json({
        room,
        secret,
        seat: "p1",
        invite,
        expires,
        game: data.game,
        games: games(this.env),
      });
    }
    if (route === "join") {
      const data = decode(join, raw);
      if (!data) return fail("incompatible");
      const invite = await digest(data.invite);
      const state = this.load();
      if (!state) return fail("expired", 410);
      if (state.p2) return fail("claimed", 409);
      if (state.invite !== invite) return fail("forbidden", 403);
      if (state.game === null ? !games(this.env).length : !games(this.env).includes(state.game))
        return fail("closed", 403);
      delete state.invite;
      state.p2 = player(hash);
      state.expires = Date.now() + 7200000;
      await this.save(state);
      return json({
        room,
        secret,
        seat: "p2",
        expires: state.expires,
        game: state.game,
        games: games(this.env),
      });
    }
    const bearer = req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    const auth = bearer ? await digest(bearer) : null;
    const state = this.load();
    if (!state) return fail("expired", 410);
    if (route === "signal") {
      if (req.headers.get("Upgrade") !== "websocket") return fail("invalid");
      if (this.ctx.getWebSockets().length >= 6) return fail("limited", 429);
      const { 0: client, 1: server } = new WebSocketPair();
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        until: Date.now() + 5000,
        start: Date.now(),
        count: 0,
        candidates: 0,
        generation: 0,
      });
      await this.save(state);
      return new Response(null, { status: 101, webSocket: client });
    }
    const seat = state.p1.hash === auth ? "p1" : state.p2?.hash === auth ? "p2" : null;
    if (!seat) return fail("forbidden", 403);
    const member = state[seat];
    if (!member) return fail("forbidden", 403);
    if (route === "ice") {
      if (!state.p2) return fail("forbidden", 403);
      if (++member.ice > 4) return fail("limited", 429);
      await this.save(state);
      return ice(this.env);
    }
    if (route === "ticket") {
      member.ticket = { hash, expires: Date.now() + 30000 };
      await this.save(state);
      return json({ ticket: secret });
    }
    if (req.method === "DELETE") {
      await this.closeRoom();
      return json({ closed: true });
    }
    return fail("closed", 404);
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const msg = decode(signal, raw, 70000);
    if (!msg) return ws.close(1008);
    const a = info(ws);
    if (!a.seat) {
      if (msg.type !== "auth" || !token.safeParse(msg.ticket).success) return ws.close(1008);
      const hash = await digest(msg.ticket);
      const state = this.load();
      if (!state || a.until <= Date.now() || info(ws).seat) return ws.close(1008);
      const seat = state.p1.ticket?.hash === hash ? "p1" : "p2";
      const member = state[seat];
      if (!member?.ticket || member.ticket.hash !== hash || member.ticket.expires <= Date.now())
        return ws.close(1008);
      delete member.ticket;
      delete state.emptyUntil;
      this.active(seat, state)?.close(1000, "replaced");
      a.seat = seat;
      a.generation = ++member.generation;
      ws.serializeAttachment(a);
      await this.save(state);
      const other = this.active(seat === "p1" ? "p2" : "p1", state);
      if (other) {
        other.send('{"type":"paired"}');
        ws.send('{"type":"paired"}');
      }
      return;
    }
    const state = this.load();
    if (!state || state[a.seat]?.generation !== a.generation) return ws.close(1008);
    if (Date.now() - a.start > 10000) {
      a.start = Date.now();
      a.count = 0;
    }
    if (
      ++a.count > 150 ||
      msg.type === "auth" ||
      msg.type === "paired" ||
      msg.type === "left" ||
      (msg.type === "offer" && a.seat !== "p1") ||
      (msg.type === "answer" && a.seat !== "p2")
    )
      return ws.close(1008);
    if (msg.type === "offer" || msg.type === "answer") a.candidates = 0;
    if (msg.type === "candidate" && ++a.candidates > 100) return ws.close(1008);
    ws.serializeAttachment(a);
    this.active(a.seat === "p1" ? "p2" : "p1", state)?.send(JSON.stringify(msg));
  }
  async webSocketClose(ws: WebSocket) {
    const state = this.load();
    if (state?.p2 && info(ws).seat && !this.active("p1", state) && !this.active("p2", state)) {
      state.emptyUntil = Date.now() + 60000;
      await this.save(state);
    }
  }
}
