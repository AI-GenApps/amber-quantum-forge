import { lobbyData, savedSupport } from "@repo/duo-protocol/saved-party";
import { digest, fail, json } from "./http";
import type { Results } from "./results";
import { recover, trustedClock } from "./saved-maintenance";
import type { Saved } from "./saved-state";

export async function summary(req: Request, storage: DurableObjectStorage, db: Results) {
  if (!/^\s*\{\s*\}\s*$/.test(await req.text())) return fail("invalid");
  const bearer = req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!bearer) return fail("forbidden", 403);
  const hash = await digest(bearer);
  const s = storage.kv.get<Saved>("savedParty");
  if (!s) return fail("expired", 410);
  if (!trustedClock(storage.sql, s, Date.now()) || !recover(s) || !db.supported(s))
    return fail("incompatible", 409);
  const now = Date.now();
  if (s.expires <= now) return fail("expired", 410);
  const m = s.members.find((t) => t.hash === hash);
  if (!m && s.pending.some((p) => p.hash === hash && p.until > now))
    return new Response(null, { status: 202 });
  if (!m)
    return s.inviteUntil > now && s.invite === hash ? json(savedSupport) : fail("forbidden", 403);
  const table = s.active ? s.table : null;
  return json({
    you: m.id,
    standings: lobbyData.parse(db.standings(s)),
    unfinished: table?.game ?? null,
    turn: table?.turn ?? null,
  });
}
