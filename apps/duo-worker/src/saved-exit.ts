import type { SavedCommand, SavedEvent } from "@repo/duo-protocol/saved-party";
import { random } from "./http";
import { depart, type Saved, successor } from "./saved-state";

type Request = Extract<SavedCommand, { type: "prepareExit" }>;
export type Permit = Request & { permit: string; until: number };
export function exitCommand(
  s: Saved,
  m: Saved["members"][number],
  c: Request | Extract<SavedCommand, { type: "leaveRoom" | "deleteRoom" | "makeHost" }>,
  now: number,
  reply: (e: SavedEvent) => void,
) {
  const { requestId, revision } = c;
  const action = c.type === "prepareExit" ? c.action : c.type;
  const request = c.type === "prepareExit" ? c : m.exit;
  const target = s.members.find(
    (t) => t.id === request?.successorId && t !== m && !t.awaitingRoster && !t.temporary,
  );
  const successorId = action === "makeHost" ? target?.id : (successor(s, m.id)?.id ?? null);
  const closes = m.id === s.ownerId && !successorId;
  const prior = m.exit;
  delete m.exit;
  const allowed =
    (action !== "makeHost" ||
      (target &&
        s.phase === "lobby" &&
        !s.selected &&
        !s.active &&
        request?.sequence === s.sequence)) &&
    revision === s.revision &&
    (action === "leaveRoom" || m.id === s.ownerId);
  if (c.type === "prepareExit") {
    if (allowed && c.successorId === successorId) {
      const permit = random();
      m.exit = { ...c, permit, until: now + 8000 };
      reply({ type: "exitPermit", requestId, permit, closes: closes || action === "deleteRoom" });
      return "silent";
    }
  } else if (
    allowed &&
    prior &&
    prior.until > now &&
    prior.revision === revision &&
    prior.action === action &&
    prior.requestId === requestId &&
    prior.permit === c.permit &&
    prior.successorId === successorId
  ) {
    if (action === "makeHost" && target) {
      m.seat = target.seat;
      target.seat = 1;
      s.members.sort((a, b) => a.seat - b.seat);
      s.ownerId = s.hostId = target.id;
      s.authorityEpoch++;
      s.revision++;
      for (const player of s.members) {
        player.epoch++;
        delete player.exit;
      }
      reply({ type: "settingsResult", requestId, ok: true });
      return "write";
    }
    reply({ type: action === "deleteRoom" ? "deleted" : "left", requestId });
    if (action === "deleteRoom" || closes) return "delete";
    depart(s, m.id);
    return "write";
  }
  reply({ type: "exitRejected", requestId });
  return "write";
}
