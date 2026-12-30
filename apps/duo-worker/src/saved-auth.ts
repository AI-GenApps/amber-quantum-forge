import { parse } from "@repo/duo-protocol/party";
import { savedAuth } from "@repo/duo-protocol/saved-party";
import { digest } from "./http";
import type { Results } from "./results";
import { info, send } from "./saved-delivery";
import { authenticate } from "./saved-members";
import type { SavedParty } from "./saved-party";
import { invitation } from "./saved-sql";
export async function login(
  party: SavedParty,
  ctx: DurableObjectState,
  db: Results,
  ws: WebSocket,
  raw: string | ArrayBuffer,
) {
  const meta = info(ws);
  if (meta.until) {
    const a = parse(savedAuth, raw);
    if (!a) return ws.close(4003);
    const hash = await digest(a.secret),
      invite = a.invite ? await digest(a.invite) : "";
    return party.run((s, now, after) => {
      if (ws.readyState !== 1 || !info(ws).until) return;
      if (meta.until <= now) {
        after(() => ws.close(4008));
        return;
      }
      if (invitation(ctx.storage.sql, hash)) {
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
        else for (const r of db.outstanding(p.id)) send(ws, r);
      });
      return "write";
    });
  }
}
