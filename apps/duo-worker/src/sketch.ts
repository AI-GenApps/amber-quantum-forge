import type { InkFrame, SavedCommand } from "@repo/duo-protocol/saved-party";
import { applyInk, drawer, sketchInput } from "@web-games/two-player-core/room";
import { info, send } from "./saved-delivery";
import type { Saved } from "./saved-state";

function current(s: Saved) {
  const t = s.table;
  if (t && "contest" in t && t.state.game === "sketch-guess" && s.phase === "playing")
    return t.state;
}
export function canvasKey(s: Saved) {
  const c = current(s);
  return c && (c.phase === "draw" || c.phase === "reveal")
    ? s.active?.matchId + "-" + c.round
    : null;
}
function allowed(s: Saved, ws: WebSocket) {
  const m = info(ws);
  return (
    !m.until &&
    m.modern &&
    (m.viewer
      ? m.viewer === s.tv?.id
      : s.members.some((p) => p.online && p.connection === m.connection))
  );
}
function read(sql: SqlStorage) {
  const rows = sql
    .exec<{ seq: number; ops: string }>("SELECT seq,ops FROM ink ORDER BY seq")
    .toArray();
  return {
    seq: rows.at(-1)?.seq ?? 0,
    ops: applyInk(
      [],
      rows.flatMap((r) => JSON.parse(r.ops) as number[]),
    ),
  };
}
type After = (fn: () => void) => void;
export function snapshot(sql: SqlStorage, s: Saved, ws: WebSocket, after: After) {
  if (canvasKey(s) && allowed(s, ws)) {
    const data: InkFrame = {
      type: "ink",
      matchId: s.active!.matchId,
      round: current(s)!.round,
      snapshot: true,
      ...read(sql),
    };
    after(() => send(ws, data));
  }
  return undefined;
}
export function sketchCommand(
  ctx: DurableObjectState,
  s: Saved,
  seat: number,
  cmd: Extract<SavedCommand, { type: "sketch" }>,
  ws: WebSocket,
  at: number,
  after: After,
) {
  const c = current(s),
    { matchId, round, action: a } = cmd;
  if (
    !c ||
    s.active?.matchId !== matchId ||
    round !== c.round ||
    at >= c.deadline ||
    (c.offlineAt && at >= c.offlineAt)
  )
    return;
  const base = { type: "ink" as const, round, matchId, snapshot: false };
  const meta = info(ws);
  if (!("ops" in a)) {
    if ("guess" in a) {
      if (at - (meta.guessAt ?? 0) < 300) {
        after(() => send(ws, { ...base, feedback: "Slow down", seq: 0, ops: [] }));
        return;
      }
      ws.serializeAttachment({ ...meta, guessAt: at });
    }
    const result = sketchInput(c, seat, a, at);
    if (result === true) {
      if (s.table) s.table.seq++;
      return "write" as const;
    }
    if (result) after(() => send(ws, { ...base, feedback: result, seq: 0, ops: [] }));
    return;
  }
  if (c.phase !== "draw" || drawer(c) !== seat) return;
  const sql = ctx.storage.sql;
  const seq = sql.exec<{ seq: number }>("SELECT COALESCE(MAX(seq),0) AS seq FROM ink").one().seq;
  if (seq !== a.base || seq >= 360) return snapshot(sql, s, ws, after);
  sql.exec("INSERT INTO ink VALUES(?,?)", seq + 1, JSON.stringify(a.ops));
  after(() => {
    for (const peer of ctx.getWebSockets())
      if (allowed(s, peer)) send(peer, { ...base, seq: seq + 1, ops: a.ops });
  });
  return undefined;
}
