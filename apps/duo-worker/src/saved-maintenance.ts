import { digest, type Env, fail } from "./http";
import { ice } from "./ice";
import { allowIce } from "./party-state";
import type { Results } from "./results";
import type { SavedParty } from "./saved-party";
import { allowMember } from "./saved-sql";
import { clearGame, day, type Saved, supported } from "./saved-state";

function knownLayout(sql: SqlStorage) {
  const versions = sql
    .exec<{ version: number }>("SELECT version FROM saved_meta LIMIT 2")
    .toArray();
  return versions.length === 1 && versions[0]?.version === 2;
}
export function trustedClock(sql: SqlStorage, s: Saved, now: number) {
  if (s.schema !== 2 || s.codec !== 1) return false;
  const tables = sql
    .exec<{ n: number }>(
      "SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name IN ('saved_meta','results','totals','budgets','invitations')",
    )
    .one();
  if (tables.n !== 5 || !knownLayout(sql)) return false;
  const rows = sql
    .exec<{ created: number; played: number | null }>(
      "SELECT created,played FROM saved_meta LIMIT 2",
    )
    .toArray();
  const meta = rows[0];
  if (rows.length !== 1 || !meta || meta.created !== s.createdAt || meta.played !== s.lastPlayedAt)
    return false;
  const base = s.lastPlayedAt ?? s.createdAt;
  if (s.expires <= now && s.active && (s.active.rulesVersion !== 1 || s.active.startedAt > base))
    return false;
  return (
    Number.isSafeInteger(s.createdAt) &&
    s.createdAt >= Date.UTC(2026, 0) &&
    Number.isSafeInteger(base) &&
    base >= s.createdAt &&
    base <= now &&
    s.expires === base + 90 * day &&
    !sql
      .exec(
        "SELECT 1 FROM results WHERE finished_at>? OR finished_at<? OR (source IN ('confirmed','table') AND finished_at>?) LIMIT 1",
        now,
        s.createdAt,
        base,
      )
      .toArray().length
  );
}
export function recover(s: Saved) {
  if (supported(s)) return true;
  if ((!s.active && !s.table && s.phase !== "playing") || (s.active && s.active.rulesVersion !== 1))
    return false;
  const copy = {
    ...s,
    active: null,
    table: undefined,
    selected: null,
    afterMatchId: null,
    pausedBy: undefined,
    phase: "lobby" as const,
    deadline: 0,
  };
  if (!supported(copy)) return false;
  s.quarantine = { active: s.active, table: s.table };
  clearGame(s);
  return true;
}
export async function retryAlarm(storage: DurableObjectStorage) {
  if (!knownLayout(storage.sql)) return;
  const row = storage.sql
    .exec<{ failures: number }>(
      "UPDATE saved_meta SET failures=min(failures+1,17) RETURNING failures",
    )
    .toArray()[0];
  if (!row) return;
  if (row.failures === 1) console.error({ event: "saved_room_alarm_failure" });
  await storage.setAlarm(Date.now() + Math.min(6 * 3600000, 1000 * 2 ** (row.failures - 1)));
}
async function limited(env: Env, key: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), 100);
    });
    return await Promise.race([timeout, env.BUDGET.limit({ key }).then((r) => !r.success)]);
  } catch {
    console.warn({ event: "saved_room_limiter_unavailable" });
    return false;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
export async function admission(
  ctx: DurableObjectState,
  env: Env,
  db: Results,
  ws: WebSocket,
  connection: string,
  operation: "history" | "finish",
) {
  const { sql, kv } = ctx.storage,
    now = Date.now();
  const s = kv.get<Saved>("savedParty");
  if (
    !s ||
    !trustedClock(sql, s, now) ||
    !supported(s) ||
    !db.supported(s) ||
    s.expires <= now ||
    (operation === "history" && ws.readyState !== 1)
  )
    return false;
  const member = s.members.find(
    (m) => (m.online || operation === "finish") && m.connection === connection,
  );
  if (
    !member ||
    !allowMember(sql, member.id, operation, now) ||
    !allowMember(sql, "room", operation, now)
  )
    return false;
  const key = `party:${operation}:${ctx.id.toString()}`;
  const limits = await Promise.all([limited(env, `${key}:${member.id}`), limited(env, key)]);
  return !limits.some(Boolean);
}
export function queue() {
  let tail = Promise.resolve();
  return <T>(job: () => Promise<T>) => {
    const pending = tail.then(job);
    tail = pending.then(
      () => {},
      () => console.error("Saved room command failed"),
    );
    return pending;
  };
}
export function finishBarrier() {
  let previous = Promise.resolve(true);
  return (permit?: Promise<boolean>) => {
    if (permit)
      previous = Promise.all([previous, permit]).then(
        ([, ok]) => ok,
        () => {
          console.error("Saved finish budget failed");
          return false;
        },
      );
    return previous;
  };
}
export async function issueIce(req: Request, env: Env, party: SavedParty) {
  await req.text();
  const hash = await digest(
    req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? "",
  );
  let status = 403;
  await party.run((s, now) => {
    const m = s.members.find((t) => t.hash === hash && t.online);
    if (!m || s.members.length < 2) return;
    if (!allowIce(m, now)) {
      status = 429;
      return;
    }
    status = 200;
    return "silent";
  });
  return status === 200 ? ice(env) : fail(status === 429 ? "limited" : "forbidden", status);
}
