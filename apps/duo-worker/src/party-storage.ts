import type { State } from "./party-state";
import type { Saved } from "./saved-state";

export function partyKind(kv: SyncKvStorage) {
  const entries = [...kv.list({ limit: 2 })];
  const first = entries[0];
  if (!first) return "empty";
  if (entries.length !== 1) return "unknown";
  const [key, value] = first;
  if (key === "savedParty")
    return (value as Saved)?.schema === 2 && (value as Saved).codec === 1 ? "saved" : "unknown";
  if (
    key !== "party" ||
    !value ||
    typeof value !== "object" ||
    "schema" in value ||
    "version" in value
  )
    return "unknown";
  const s = value as Partial<State>;
  return Array.isArray(s.members) &&
    Array.isArray(s.pending) &&
    Number.isSafeInteger(s.expires) &&
    s.members[0]?.seat === 1
    ? "legacy"
    : "unknown";
}

export function clearLegacy(storage: DurableObjectStorage) {
  if (partyKind(storage.kv) !== "legacy") return;
  storage.kv.delete("party");
  return storage.deleteAlarm();
}
