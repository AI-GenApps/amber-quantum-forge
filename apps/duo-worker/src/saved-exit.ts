import type { SavedCommand, SavedEvent } from "@repo/duo-protocol/saved-party";
import { random } from "./http";
import { depart, type Saved, successor } from "./saved-state";

type Request = Extract<SavedCommand, { type: "prepareExit" }>;
export type Permit = Request & { permit: string; until: number };
export function exitCommand(
  s: Saved,
  m: Saved["members"][number],
  c: Request | Extract<SavedCommand, { type: "leaveRoom" | "deleteRoom" }>,
  now: number,
  reply: (e: SavedEvent) => void,
) {
  const { requestId, revision } = c;
  const successorId = successor(s, m.id)?.id ?? null;
  const closes = m.id === s.ownerId && !successorId;
  const prior = m.exit;
  delete m.exit;
  const action = c.type === "prepareExit" ? c.action : c.type;
  const allowed = revision === s.revision && (action === "leaveRoom" || m.id === s.ownerId);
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
    reply({ type: action === "deleteRoom" ? "deleted" : "left", requestId });
    if (action === "deleteRoom" || closes) return "delete";
    depart(s, m.id);
    return "write";
  }
  reply({ type: "exitRejected", requestId });
  return "write";
}
