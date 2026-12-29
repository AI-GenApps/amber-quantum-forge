import type { Session } from "./session";
export function hasMatch(s: Session) {
  const r = s.roster;
  return (
    r?.selected &&
    (r.table ||
      s.board ||
      s.group.pair?.match ||
      (s.group.restored?.game === r.selected && s.group.restored.state))
  );
}
