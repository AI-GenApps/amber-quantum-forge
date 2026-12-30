import { parse } from "@repo/duo-protocol/party";
import { savedAuth, savedCommand, savedSupport } from "@repo/duo-protocol/saved-party";
import { digest, type Env, fail, json, random } from "./http";
import { partyKind } from "./party-storage";
import { Results } from "./results";
import { accept, charge, hostReady, info, publish, relay, send } from "./saved-delivery";
import { exitCommand } from "./saved-exit";
import { finishRoll, gameCommand, refusedQuestion } from "./saved-game";
import { admission, issueIce, queue, recover, retryAlarm, trustedClock } from "./saved-maintenance";
import { authenticate, editSettings, manage } from "./saved-members";
import { invitation } from "./saved-sql";
import type { Saved } from "./saved-state";
import { createState, projection, pruneSaved, schedule, supported } from "./saved-state";
import { summary } from "./saved-summary";
import { viewer } from "./tv";
import { acceptFeed } from "./tv-games";

type Action = (
  s: Saved,
  now: number,
  after: (fn: () => void) => void,
) => "delete" | "write" | "silent" | "feed" | undefined;
const key = "savedParty";
export class SavedParty {
  private db: Results;
  private ordered = queue();
  constructor(
    private ctx: DurableObjectState,
    private env: Env,
  ) {
    this.db = new Results(ctx.storage.sql);
  }
  async create(req: Request, version?: "party-4") {
    // Once live rooms exist, disable creation with SAVED_ROOMS only. Never deploy an older Worker.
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
        this.db.init(s);
        storage.kv.put(key, s);
        return true;
      })
    )
      return fail("incompatible");
    try {
      await storage.setAlarm(s.inviteUntil);
    } catch {
      await retryAlarm(this.ctx.storage);
    }
    return json({ room: req.headers.get("X-Room"), secret, invite, version });
  }
  run(action?: Action, closing?: WebSocket) {
    const arrival = Date.now();
    return this.ordered(() => this.apply(action, closing, arrival));
  }
  private async apply(action?: Action, closing?: WebSocket, arrival?: number) {
    try {
      return await this.commit(action, closing, arrival);
    } catch (error) {
      await retryAlarm(this.ctx.storage);
      if (!action && !closing) return false;
      throw error;
    }
  }
  private async commit(action?: Action, closing?: WebSocket, arrival?: number) {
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
      if (!s || !trustedClock(storage.sql, s, now)) return;
      const previous = s.revision;
      if (s.expires > now && (!recover(s) || !this.db.supported(s))) return { expiry: s.expires };
      const alive = s.expires > now;
      const changed =
        alive && (pruneSaved(s, now, (id) => sockets.has(id)) || previous !== s.revision);
      const expired = alive ? this.db.cleanup(s, arrival ?? now) : [];
      const table = s.pair && s.active ? s.table : undefined;
      const op = alive ? action?.(s, now, (f) => effects.push(f)) : "delete";
      if (op === "delete") {
        storage.sql.exec(
          "DROP TABLE results; DROP TABLE totals; DROP TABLE saved_meta; DROP TABLE budgets; DROP TABLE invitations",
        );
        storage.kv.delete(key);
        return { deleted: true as const };
      }
      const publish =
        finishRoll(s, this.db, now, this.env) || changed || op === "write" || expired.length > 0;
      if (publish) s.sequence++;
      if (publish || op === "silent" || op === "feed") {
        if (!supported(s)) throw Error("Invalid saved room transition");
        storage.sql.exec(
          "UPDATE saved_meta SET played=? WHERE played IS NOT ?",
          s.lastPlayedAt,
          s.lastPlayedAt,
        );
        storage.kv.put(key, s);
      }
      const finalTable = table?.turn === null && !s.selected ? table : undefined;
      return { deleted: false as const, s, publish, feed: op === "feed", expired, finalTable };
    });
    if (!state) return false;
    if (state.expiry !== undefined) {
      await storage.setAlarm(state.expiry);
      return false;
    }
    let auth: number[] = [];
    try {
      auth = publish(sockets, effects, this.db, now, state);
    } finally {
      try {
        if (state.deleted) await storage.deleteAlarm();
        else {
          const at = schedule(state.s, auth, this.db.next());
          if ((await storage.getAlarm()) !== at) await storage.setAlarm(at);
        }
        if (!state.deleted) storage.sql.exec("UPDATE saved_meta SET failures=0 WHERE failures<>0");
      } catch {
        await retryAlarm(this.ctx.storage);
      }
    }
    return !state.deleted;
  }
  async fetch(req: Request) {
    const url = new URL(req.url);
    const arrival = Date.now();
    if (url.pathname.endsWith("/summary")) {
      await this.ordered(async () => {
        const s = this.ctx.storage.kv.get<Saved>(key);
        if (!s || !trustedClock(this.ctx.storage.sql, s, arrival)) return;
        const due = this.db.next();
        if (due && due <= arrival) await this.apply(undefined, undefined, arrival);
      });
      return summary(req, this.ctx.storage, this.db);
    }
    if (url.pathname.endsWith("/ice")) return issueIce(req, this.env, this);
    if (url.searchParams.get("version") !== savedSupport.version) return fail("incompatible", 409);
    return this.ordered(async () => {
      if (this.ctx.getWebSockets().filter((ws) => !info(ws).viewer).length >= 16)
        return fail("limited", 429);
      const pair = accept(this.ctx);
      if (!(await this.apply(undefined, undefined, arrival))) {
        if (pair[1].readyState === 1) pair[1].close(4001);
        return fail("expired", 410);
      }
      return new Response(null, { status: 101, webSocket: pair[0] });
    });
  }
  async message(ws: WebSocket, raw: string | ArrayBuffer) {
    const arrival = Date.now();
    const meta = info(ws);
    if (await viewer(this, ws, raw, this.db)) return;
    if (!meta.modern && !meta.until) return ws.close(4003);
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
        if (invitation(this.ctx.storage.sql, hash)) {
          after(() => ws.close(4003));
          return;
        }
        const p = authenticate(s, meta.connection, a.profile, hash, invite, now, a.durable);
        if (typeof p === "number") {
          after(() => ws.close(p));
          return;
        }
        if (!("code" in p) && p.exit?.permit !== a.resumePermit) delete p.exit;
        after(() => {
          ws.serializeAttachment({ ...info(ws), modern: true, until: 0 });
          if ("code" in p) send(ws, { type: "pending", code: p.code, waiting: p.waiting });
          else for (const r of this.db.outstanding(p.id)) send(ws, r);
        });
        return "write";
      });
    }
    const c = parse(savedCommand, raw, 50000);
    if (!c || (c.type !== "finish" && !charge(ws, meta, c.type === "progress")))
      return ws.close(4003);
    if (c.type === "history" || c.type === "gameScores") {
      if (!(await admission(this.ctx, this.env, this.db, ws, meta.connection, "history")))
        return send(ws, {
          type: "readLimited",
          requestId: c.requestId,
          retryMs: 61000 - (Date.now() % 60000),
        });
    }
    const permit =
      c.type === "finish"
        ? admission(this.ctx, this.env, this.db, ws, meta.connection, "finish")
        : undefined;
    return this.ordered(async () => {
      if (c.type === "finish" && !(await permit))
        return send(ws, { type: "retryFinish", matchId: c.matchId });
      const invite = c.type === "rotate" ? random() : "";
      const hash = invite ? await digest(invite) : "";
      const action: Action = (s, now, after) => {
        const m = s.members.find(
          (t) => t.connection === meta.connection && (t.online || c.type === "finish"),
        );
        if (!m || (c.type !== "finish" && ws.readyState !== 1)) {
          if (ws.readyState === 1) after(() => ws.close(4003));
          return;
        }
        const host = m.id === s.hostId;
        if (c.type === "askChange" && !hostReady(s, this.ctx.getWebSockets())) return;
        if (c.type === "gameScores") {
          after(() => send(ws, this.db.byGame(s, c)));
          return;
        }
        if (c.type === "history") {
          after(() => send(ws, this.db.history(s, c)));
          return;
        }
        if (c.type === "resync") {
          if (m.awaitingRoster && !m.temporary && !m.establishAt) {
            m.establishAt = now + 15000;
            return "silent";
          }
          after(() => {
            send(ws, projection(s, m.id));
            send(ws, this.db.standings(s));
          });
          return;
        }
        if (
          c.type === "prepareExit" ||
          c.type === "makeHost" ||
          c.type === "leaveRoom" ||
          c.type === "deleteRoom"
        ) {
          return exitCommand(s, m, c, now, (e) => after(() => send(ws, e)));
        }
        if (c.type === "editRoom" || c.type === "editMember") {
          const ok = editSettings(s, m, c);
          after(() => send(ws, { type: "settingsResult", requestId: c.requestId, ok }));
          return ok ? "write" : undefined;
        }
        if (c.type === "profile") {
          delete m.customProfile;
          m.profile = c.profile;
          return "write";
        }
        if (c.type === "signal") return relay(this.ctx, s, m, c, after);
        if (c.type === "finish" || c.type === "noReport") {
          const r = this.db.report(s, m.id, c, now, arrival);
          if (r?.status === "disputed" && s.finished?.matchId === c.matchId) delete s.finished.race;
          else if (r && c.type === "finish") acceptFeed(s, m.id, c, now);
          if (!r) {
            if (c.type === "finish" && this.db.obsolete(s, c.matchId))
              after(() => send(ws, { type: "receipt", matchId: c.matchId, status: "unconfirmed" }));
            return;
          }
          after(() => {
            for (const peer of this.ctx.getWebSockets())
              if (s.members.some((t) => t.connection === info(peer).connection)) send(peer, r);
          });
          return "write";
        }
        if (host && manage(s, c, hash, now)) {
          if (invite) {
            this.ctx.storage.sql.exec("INSERT INTO invitations VALUES(?)", hash);
            after(() => send(ws, { type: "invite", invite }));
          }
          return "write";
        }
        const change = gameCommand(s, m, c, this.db, now, arrival);
        const question = change ? undefined : refusedQuestion(s, m.seat, c);
        if (question) after(() => send(ws, { type: "answerClosed", question }));
        if (change === "capacity") after(() => send(ws, { type: "capacity" }));
        else if (change && c.type === "progress")
          return acceptFeed(s, m.id, c, now) ? "feed" : "silent";
        else if (change) return "write";
        else if (c.type === "pairReady") after(() => send(ws, projection(s, m.id)));
      };
      return this.apply(action, undefined, arrival);
    });
  }
}
