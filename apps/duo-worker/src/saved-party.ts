import { parse } from "@repo/duo-protocol/party";
import {
  lobbyData,
  type SavedEvent,
  savedAuth,
  savedCommand,
  savedSupport,
} from "@repo/duo-protocol/saved-party";
import { digest, type Env, fail, json, random } from "./http";
import { ice } from "./ice";
import { allowIce } from "./party-state";
import { partyKind } from "./party-storage";
import { Results } from "./results";
import { gameCommand } from "./saved-game";
import { authenticate, manage } from "./saved-members";
import {
  createState,
  depart,
  projection,
  pruneSaved,
  type Saved,
  schedule,
  supported,
} from "./saved-state";

type Meta = { connection: string; until: number; start: number; count: number };
const info = (ws: WebSocket): Meta => ws.deserializeAttachment();
function send(ws: WebSocket, data: SavedEvent) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
}
type Action = (
  s: Saved,
  now: number,
  after: (fn: () => void) => void,
) => "delete" | "write" | "silent" | undefined;
const key = "savedParty";
export class SavedParty {
  private db: Results;
  constructor(
    private ctx: DurableObjectState,
    private env: Env,
  ) {
    this.db = new Results(ctx.storage.sql);
  }
  async create(req: Request) {
    if (this.env.SAVED_ROOMS !== true) return fail("incompatible");
    const secret = random(),
      invite = random();
    const s = createState(
      await digest(secret),
      await digest(invite),
      this.env.PARTY_MAX ?? 2,
      Date.now(),
    );
    const storage = this.ctx.storage;
    if (
      !storage.transactionSync(() => {
        if (partyKind(storage.kv) !== "empty") return false;
        this.db.init();
        storage.kv.put(key, s);
        return true;
      })
    )
      return fail("incompatible");
    await storage.setAlarm(s.inviteUntil);
    return json({ room: req.headers.get("X-Room"), secret, invite });
  }
  async run(action?: Action, closing?: WebSocket) {
    const storage = this.ctx.storage;
    const now = Date.now();
    const sockets = new Map(
      this.ctx
        .getWebSockets()
        .filter((ws) => ws !== closing && ws.readyState === 1)
        .map((ws) => [info(ws).connection, ws]),
    );
    const effects: Array<() => void> = [];
    const state = storage.transactionSync(() => {
      const s = storage.kv.get<Saved>(key);
      if (!s || !supported(s)) return;
      const alive = s.expires > now;
      const changed = alive && pruneSaved(s, now, (id) => sockets.has(id));
      const cleanup = this.db.next();
      const expired = cleanup && cleanup <= now ? this.db.cleanup(now) : [];
      const op = alive ? action?.(s, now, (f) => effects.push(f)) : "delete";
      if (op === "delete") {
        storage.sql.exec("DROP TABLE results; DROP TABLE totals");
        storage.kv.delete(key);
        return { deleted: true as const };
      }
      const publish = changed || op === "write";
      if (publish) s.sequence++;
      if (publish || op === "silent") storage.kv.put(key, s);
      return { deleted: false as const, s, publish, expired };
    });
    if (!state) return false;
    for (const effect of effects) effect();
    if (state.deleted) {
      for (const ws of sockets.values()) if (ws.readyState === 1) ws.close(4001);
      await storage.deleteAlarm();
      return false;
    }
    const { s, publish, expired } = state;
    const auth: number[] = [];
    const standings = publish && s.members.length ? lobbyData.parse(this.db.standings(s)) : null;
    for (const [connection, ws] of sockets) {
      if (ws.readyState !== 1) continue;
      const { until } = info(ws);
      if (until) {
        if (until <= now) ws.close(4008);
        else auth.push(until);
        continue;
      }
      const m = s.members.find((p) => p.connection === connection);
      if (m) {
        if (standings) {
          send(ws, projection(s, m.id));
          send(ws, standings);
        }
        for (const r of expired) send(ws, r);
      } else if (!s.pending.some((p) => p.connection === connection)) ws.close(4003);
    }
    const at = schedule(s, auth, this.db.next());
    if ((await storage.getAlarm()) !== at) await storage.setAlarm(at);
    return true;
  }
  async fetch(req: Request) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/ice")) {
      await req.text();
      const hash = await digest(
        req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? "",
      );
      let status = 403;
      await this.run((s, now) => {
        const m = s.members.find((t) => t.hash === hash && t.online);
        if (!m || s.members.length < 2) return;
        if (!allowIce(m, now)) {
          status = 429;
          return;
        }
        status = 200;
        return "silent";
      });
      return status === 200
        ? ice(this.env)
        : fail(status === 429 ? "limited" : "forbidden", status);
    }
    if (url.searchParams.get("version") !== savedSupport.version) return fail("incompatible", 409);
    if (this.ctx.getWebSockets().length >= 16) return fail("limited", 429);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({
      connection: random(),
      until: Date.now() + 5000,
      start: Date.now(),
      count: 0,
    });
    if (!(await this.run())) {
      if (pair[1].readyState === 1) pair[1].close(4001);
      return fail("expired", 410);
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async message(ws: WebSocket, raw: string | ArrayBuffer) {
    const meta = info(ws);
    if (Date.now() - meta.start >= 10000) {
      meta.start = Date.now();
      meta.count = 0;
    }
    if (++meta.count > 60) return ws.close(4003);
    ws.serializeAttachment(meta);
    if (meta.until) {
      const a = parse(savedAuth, raw);
      if (!a) return ws.close(4003);
      const hash = await digest(a.secret),
        invite = a.invite ? await digest(a.invite) : "";
      return this.run((s, now, after) => {
        if (ws.readyState !== 1 || !info(ws).until) return;
        if (meta.until <= now) {
          after(() => ws.close(4008));
          return;
        }
        const p = authenticate(s, meta.connection, a.profile, hash, invite, now);
        if (typeof p === "number") {
          after(() => ws.close(p));
          return;
        }
        after(() => {
          ws.serializeAttachment({ ...info(ws), until: 0 });
          if ("code" in p) send(ws, { type: "pending", code: p.code, waiting: p.waiting });
          else for (const r of this.db.outstanding(p.id)) send(ws, r);
        });
        return "write";
      });
    }
    const c = parse(savedCommand, raw, 50000);
    if (!c) return ws.close(4003);
    if (c.type === "history" || c.type === "finish") {
      const key = `party:${c.type}:${this.ctx.id.toString()}`;
      if (!(await this.env.BUDGET.limit({ key })).success) return ws.close(4013);
    }
    const invite = c.type === "rotate" ? random() : "";
    const hash = invite ? await digest(invite) : "";
    return this.run((s, now, after) => {
      const m = s.members.find((t) => t.connection === meta.connection && t.online);
      if (!m || ws.readyState !== 1) {
        after(() => {
          if (ws.readyState === 1) ws.close(4003);
        });
        return;
      }
      const host = m.id === s.hostId;
      if (c.type === "history") {
        after(() => send(ws, this.db.history(s, c)));
        return;
      }
      if (c.type === "resync") {
        after(() => {
          send(ws, projection(s, m.id));
          send(ws, this.db.standings(s));
        });
        return;
      }
      if (c.type === "profile") {
        m.profile = c.profile;
        return "write";
      }
      if (c.type === "signal") {
        const target = s.members.find((t) => t.id === c.peer && t.online);
        if (
          !target ||
          host === (target.seat === 1) ||
          host !== (c.kind === "offer") ||
          c.epoch !== (host ? target : m).epoch
        )
          return;
        const peer = this.ctx.getWebSockets().find((t) => info(t).connection === target.connection);
        if (peer) after(() => send(peer, { ...c, peer: m.id }));
        return;
      }
      if (c.type === "deleteRoom" || c.type === "leaveRoom") {
        if (c.revision !== s.revision || (!host && c.type === "deleteRoom")) return;
        after(() =>
          send(ws, { type: c.type === "deleteRoom" ? "deleted" : "left", requestId: c.requestId }),
        );
        if (c.type === "deleteRoom") return "delete";
        depart(s, m.id);
        return "write";
      }
      if (c.type === "finish") {
        const r = this.db.report(s, m.id, c, now);
        if (!r) return;
        after(() => {
          for (const peer of this.ctx.getWebSockets())
            if (s.members.some((t) => t.connection === info(peer).connection)) send(peer, r);
        });
        return "write";
      }
      if (host && manage(s, c, hash, now)) {
        if (invite) after(() => send(ws, { type: "invite", invite }));
        return "write";
      }
      const change = gameCommand(s, m, c, this.db, now);
      if (change === "capacity") after(() => send(ws, { type: "capacity" }));
      else if (change) return "write";
      else if (c.type === "pairReady") after(() => send(ws, projection(s, m.id)));
    });
  }
}
