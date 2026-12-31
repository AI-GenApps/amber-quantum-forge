import { DurableObject } from "cloudflare:workers";
import {
  createOffer,
  createParty,
  createSaved,
  parse,
  savedSupport,
  version,
} from "@repo/duo-protocol/party";
import { type Env, fail } from "./http";
import { LegacyParty } from "./legacy-party";
import { partyKind } from "./party-storage";
import { SavedParty } from "./saved-party";
import { claim, control, expire, pairing } from "./tv";

export class Party extends DurableObject<Env> {
  private get legacy() {
    return new LegacyParty(this.ctx, this.env);
  }
  private readonly saved = new SavedParty(this.ctx, this.env);
  async fetch(req: Request) {
    const url = new URL(req.url);
    if (url.pathname === "/claim") return claim(this.ctx, req.headers.get("X-Room")!);
    if (req.headers.has("X-Pair")) return pairing(this.ctx, req.headers.get("X-Pair")!, Date.now());
    if (url.pathname.endsWith("/tv")) return control(req, this.env, this.ctx.storage, this.saved);
    if (url.pathname.endsWith("/parties")) {
      const raw = await req.text();
      if (partyKind(this.ctx.storage.kv) !== "empty") return fail("incompatible", 409);
      const offer = parse(createOffer, raw, 1024);
      if (offer) {
        if (
          this.env.SAVED_ROOMS === true &&
          (offer.versions.includes(savedSupport.version) ||
            (offer.versions.length === 1 &&
              offer.versions[0] === version &&
              url.searchParams.get("offer") === savedSupport.version))
        )
          return this.saved.create(req, savedSupport.version);
        if (offer.versions.includes(version)) return this.legacy.create(req, version);
        return fail("incompatible");
      }
      if (parse(createSaved, raw, 1024)) return this.saved.create(req);
      if (parse(createParty, raw, 1024)) return this.legacy.create(req);
      return fail("incompatible");
    }
    const kind = partyKind(this.ctx.storage.kv);
    if (kind === "empty") {
      await req.text();
      return url.pathname.endsWith("/ice") ? fail("forbidden", 403) : fail("expired", 410);
    }
    if (kind !== "saved" && url.pathname.endsWith("/summary")) {
      await req.text();
      return fail("incompatible", 409);
    }
    if (kind === "saved") return this.saved.fetch(req);
    if (kind === "unknown" || url.searchParams.get("version") === savedSupport.version)
      return fail("incompatible", 409);
    return this.legacy.fetch(req);
  }
  async alarm() {
    if (this.ctx.storage.kv.get("pairing") !== undefined) return expire(this.ctx);
    const kind = partyKind(this.ctx.storage.kv);
    if (kind === "legacy") await this.legacy.alarm();
    if (kind === "saved") await this.saved.run();
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw === "string" && (raw.startsWith("tv:") || raw.startsWith("seen:"))) {
      if (!this.saved.stream.initialized && partyKind(this.ctx.storage.kv) === "saved")
        await this.saved.run();
      return this.saved.stream.receive(ws, raw, Date.now());
    }
    const kind = partyKind(this.ctx.storage.kv);
    if (raw === "renew" && this.ctx.storage.kv.get<number>("pairing")) {
      this.ctx.storage.kv.put("pairing", 0);
      ws.close(4008);
      return;
    }
    if (kind === "saved") await this.saved.message(ws, raw);
    else if (kind === "legacy") await this.legacy.webSocketMessage(ws, raw);
    else if (ws.readyState === 1) ws.close(4003);
  }
  async webSocketClose(ws: WebSocket) {
    const kind = partyKind(this.ctx.storage.kv);
    if (kind === "legacy") return this.legacy.webSocketClose(ws);
    if (ws.readyState === 2) ws.close(1000);
    if (kind === "saved") await this.saved.run(undefined, ws);
  }
}
