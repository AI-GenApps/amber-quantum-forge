import type { Profile } from "@repo/duo-protocol";
import { manifest } from "@repo/duo-protocol/party";
import type { SavedCommand } from "@repo/duo-protocol/saved-party";
import { random } from "./http";
import { duel, order } from "./lineup";
import { reset } from "./party-state";
import { admit, clearGame, depart, participant, type Saved } from "./saved-state";

export function authenticate(
  s: Saved,
  connection: string,
  profile: Profile,
  hash: string,
  invite: string,
  now: number,
  durable = true,
) {
  if (hash === invite || hash === s.invite) return 4003;
  const m = s.members.find((p) => p.hash === hash);
  if (m) {
    if (durable && connection !== m.connection) {
      delete m.awaitingRoster;
      delete m.temporary;
      delete m.establishAt;
    }
    if (!durable) m.temporary = true;
    admit(s, m, connection, profile, now);
    return m;
  }
  const previous = s.pending.find((p) => p.hash === hash);
  if (previous && previous.until > now && (!invite || invite === s.invite)) {
    previous.connection = connection;
    previous.temporary = !durable;
    return { ...previous, waiting: !!previous.waiting };
  }
  if (!s.inviteUntil || invite !== s.invite || previous) return 4003;
  if (s.members.length >= s.limit || s.pending.length >= 8) return 4002;
  let code: string;
  do {
    code = String(1000 + (Number.parseInt(random().slice(0, 8), 16) % 9000));
  } while (s.pending.some((p) => p.code === code));
  const deferred = waiting(s);
  const p = {
    id: random(),
    hash,
    profile,
    connection,
    code,
    waiting: deferred,
    requestedAt: now,
    temporary: !durable,
    until: deferred ? now + 900000 : s.inviteUntil,
  };
  s.pending.push(p);
  return p;
}
export function manage(s: Saved, c: SavedCommand, hash: string, now: number) {
  if (c.type === "rotate" || c.type === "lock") {
    if (s.members.some((m) => m.hash === hash)) return false;
    s.pending = [];
    s.invite = hash;
    s.inviteUntil = hash ? now + 120000 : 0;
    return true;
  }
  if (c.type === "remove" && c.id !== s.ownerId && s.members.some((p) => p.id === c.id)) {
    depart(s, c.id);
    return true;
  }
  if (c.type !== "approve" && c.type !== "deny") return false;
  const p = s.pending.find((t) => t.id === c.id);
  if (!p) return false;
  if (c.type === "approve") {
    const seat = [2, 3, 4, 5].find((i) => !s.members.some((t) => t.seat === i));
    const displaySeat = [1, 2, 3, 4, 5].find((i) => !s.members.some((t) => t.displaySeat === i));
    if (!seat || !displaySeat || waiting(s) || s.members.length >= s.limit || p.until <= now)
      return false;
    if (duel(s.selected) && s.members.length === 2 && s.phase === "result") clearGame(s);
    if (duel(s.selected)) s.pair ??= s.members.map((m) => m.id);
    s.line = [...order(s), p.id];
    s.members.push({
      ...participant(p.hash, seat, p.profile, now, p.connection, p.id),
      displaySeat,
      awaitingRoster: true,
      temporary: !!p.temporary,
    });
    s.members.sort((a, b) => a.seat - b.seat);
    if (!s.pair && s.selected !== "sketch-guess" && s.selected !== "quiz-night") reset(s);
    if (s.members.length === s.limit) s.pending = [];
  }
  s.pending = s.pending.filter((t) => t.id !== c.id);
  return true;
}

export function editSettings(
  s: Saved,
  m: Saved["members"][number],
  c: Extract<SavedCommand, { type: "editRoom" | "editMember" }>,
) {
  if (m.edits?.includes(c.requestId)) return false;
  if (c.type === "editMember") m.profile = m.customProfile = c.profile;
  else {
    if (m.id !== s.ownerId || c.authorityEpoch !== s.authorityEpoch) return false;
    s.style = { ...s.style, ...c.patch };
  }
  m.edits = [c.requestId, ...(m.edits ?? []).slice(0, 15)];
  return true;
}

function waiting(s: Saved) {
  if (s.selected === "sketch-guess" || s.selected === "quiz-night") return false;
  return (
    !duel(s.selected) && (s.phase !== "lobby" || (!!s.selected && s.selected !== manifest.game))
  );
}
