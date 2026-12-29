import { DurableObject } from "cloudflare:workers";
import { createParty, createSaved, parse, savedSupport } from "@repo/duo-protocol/party";
import { type Env, fail } from "./http";
import { LegacyParty } from "./legacy-party";
import { partyKind } from "./party-storage";
import { SavedParty } from "./saved-party";

export class Party extends DurableObject<Env> {
  private get legacy() {
    return new LegacyParty(this.ctx, this.env);
  }
  private get saved() {
    return new SavedParty(this.ctx, this.env);
  }
  async fetch(req: Request) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/parties")) {
      const raw = await req.text();
      if (partyKind(this.ctx.storage.kv) !== "empty") return fail("incompatible", 409);
      if (parse(createSaved, raw, 1024)) return this.saved.create(req);
      if (parse(createParty, raw, 1024)) return this.legacy.create(req);
      return fail("incompatible");
    }
    const kind = partyKind(this.ctx.storage.kv);
    if (kind === "empty") return fail("expired", 410);
    if (kind === "saved") return this.saved.fetch(req);
    if (kind === "unknown" || url.searchParams.get("version") === savedSupport.version)
      return fail("incompatible", 409);
    return this.legacy.fetch(req);
  }
  async alarm() {
    const kind = partyKind(this.ctx.storage.kv);
    if (kind === "legacy") await this.legacy.alarm();
    if (kind === "saved") await this.saved.run();
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const kind = partyKind(this.ctx.storage.kv);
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
