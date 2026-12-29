import type { Profile } from "@repo/duo-protocol";
import { isTable } from "@repo/duo-protocol/games";
import { type Choice, grace, manifest } from "@repo/duo-protocol/party";
import { savedRoster } from "@repo/duo-protocol/saved-party";
import { random } from "./http";
import { member, reset, rosterFor, type State } from "./party-state";

export const day = 86400000;
type Member = State["members"][number] & {
  joinedAt: number;
  profile: Profile;
  online: boolean;
  awaySince: number | null;
  waitUntil: number | null;
  connection: string;
};
export type Active = {
  matchId: string;
  game: Choice;
  generation: number;
  startedAt: number;
  playerIds: string[];
  seatToId: Record<number, string>;
  progress: number;
  votes: Record<string, number>;
};
export interface Saved extends State {
  schema: 1;
  codec: 1;
  createdAt: number;
  lastPlayedAt: number | null;
  lastGame: Choice | null;
  ownerId: string;
  hostId: string;
  authorityEpoch: number;
  sequence: number;
  nextOrdinal: number;
  active: Active | null;
  afterMatchId: string | null;
  members: Member[];
  pending: (State["pending"][number] & {
    profile: Profile;
    connection: string;
    requestedAt: number;
  })[];
}

export function participant(
  hash: string,
  seat: number,
  profile: Profile,
  now: number,
  connection: string,
  id = random(),
): Member {
  return {
    ...member(hash, seat, id),
    joinedAt: now,
    profile,
    online: !!connection,
    connection,
    epoch: connection ? 1 : 0,
    until: 0,
    awaySince: connection ? null : now,
    waitUntil: null,
  };
}
export function createState(hash: string, invite: string, limit: number, now: number): Saved {
  const host = participant(hash, 1, { name: "Player", avatar: "☀", color: "gold" }, now, "");
  return {
    schema: 1,
    codec: 1,
    createdAt: now,
    lastPlayedAt: null,
    lastGame: null,
    ownerId: host.id,
    hostId: host.id,
    authorityEpoch: 1,
    sequence: 1,
    nextOrdinal: 1,
    active: null,
    afterMatchId: null,
    members: [host],
    pending: [],
    invite,
    inviteUntil: now + 120000,
    expires: now + 90 * day,
    phase: "lobby",
    revision: 1,
    generation: 0,
    deadline: 0,
    limit,
  };
}
export function supported(s: Saved) {
  return (
    s?.schema === 1 &&
    s.codec === 1 &&
    Number.isSafeInteger(s.createdAt) &&
    Number.isSafeInteger(s.nextOrdinal) &&
    Number.isSafeInteger(s.sequence) &&
    Number.isSafeInteger(s.expires) &&
    s.expires === (s.lastPlayedAt ?? s.createdAt) + 90 * day &&
    Array.isArray(s.members) &&
    Array.isArray(s.pending) &&
    s.members.length <= 5 &&
    (!s.members.length ||
      (s.members[0]?.id === s.hostId && s.ownerId === s.hostId && s.members[0]?.seat === 1)) &&
    s.members.every((m) => typeof m?.online === "boolean" && !!m.profile) &&
    (!s.table ||
      (isTable(s.table.game) &&
        s.table.game === s.selected &&
        Array.isArray(s.table.seats) &&
        s.table.seats.length === s.members.length &&
        s.table.seats.every((seat) => s.members.some((m) => m.seat === seat)) &&
        !!s.table.state)) &&
    (!s.active ||
      (s.active.game === s.selected &&
        s.active.generation === s.generation &&
        isTable(s.active.game) === !!s.table &&
        Array.isArray(s.active.playerIds) &&
        s.active.playerIds.length === s.members.length &&
        s.members.every(
          (m) => s.active?.seatToId?.[m.seat] === m.id && s.active.playerIds.includes(m.id),
        )))
  );
}
export function played(s: Saved, now: number) {
  s.lastPlayedAt = now;
  s.expires = now + 90 * day;
}
export function clearGame(s: Saved) {
  s.active = null;
  s.afterMatchId = null;
  s.selected = null;
  reset(s);
}
export function disconnect(s: Saved, m: Member, now: number) {
  if (!m.online) return;
  m.online = false;
  m.awaySince = now;
  m.waitUntil = now + grace;
  m.ready = false;
  m.ack = false;
  if (s.active && !s.table && s.phase !== "paused") reset(s, "paused");
}
export function admit(s: Saved, m: Member, connection: string, profile: Profile, now: number) {
  if (m.online) disconnect(s, m, now);
  m.online = true;
  m.connection = connection;
  m.profile = profile;
  m.awaySince = m.waitUntil = null;
  m.epoch++;
  if (m.id === s.hostId) for (const guest of s.members.slice(1)) guest.epoch++;
}
export function depart(s: Saved, id: string) {
  s.members = s.members.filter((m) => m.id !== id);
  clearGame(s);
  s.invite = "";
  s.inviteUntil = 0;
  s.pending = [];
  if (id !== s.ownerId || !s.members.length) return;
  const next = [...s.members].sort(
    (a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id),
  )[0];
  if (!next) throw Error("Missing successor");
  s.ownerId = s.hostId = next.id;
  s.authorityEpoch++;
  next.seat = 1;
  s.members.sort((a, b) => a.seat - b.seat);
  for (const m of s.members) m.epoch++;
}
export function pruneSaved(s: Saved, now: number, connected: (connection: string) => boolean) {
  let changed = false;
  for (const m of s.members) {
    if (m.online && !connected(m.connection)) {
      disconnect(s, m, now);
      changed = true;
    }
    if (m.waitUntil !== null && m.waitUntil <= now) {
      m.waitUntil = null;
      if (s.active && !s.table) clearGame(s);
      changed = true;
    }
  }
  const count = s.pending.length;
  s.pending = s.pending.filter((p) => p.until > now && connected(p.connection));
  if (s.inviteUntil && s.inviteUntil <= now) {
    s.inviteUntil = 0;
    s.invite = "";
    changed = true;
  }
  if (s.deadline && s.deadline <= now) {
    if (s.table) {
      s.phase = "playing";
      s.deadline = 0;
    } else reset(s, "paused");
    changed = true;
  }
  return changed || s.pending.length !== count;
}
export function schedule(s: Saved, auth: number[], cleanup: number) {
  return Math.min(
    ...[
      s.expires,
      s.deadline,
      s.inviteUntil,
      cleanup,
      ...auth,
      ...s.pending.map((p) => p.until),
      ...s.members.map((m) => m.waitUntil ?? 0),
    ].filter(Boolean),
  );
}
export function projection(s: Saved, you: string) {
  const base = rosterFor(s, you, true, true);
  return savedRoster.parse({
    ...base,
    coordinated: true,
    sequence: s.sequence,
    ownerId: s.ownerId,
    hostId: s.hostId,
    authorityEpoch: s.authorityEpoch,
    matchId: s.active?.matchId ?? null,
    afterMatchId: s.afterMatchId,
    members: s.members.map(({ id, seat, epoch, ready, online, waitUntil }) => ({
      id,
      seat,
      epoch,
      ready,
      online,
      until: waitUntil ?? 0,
    })),
  });
}
export function defer(s: Saved) {
  for (const p of s.pending) {
    p.waiting = true;
    p.until = p.requestedAt + 900000;
  }
}
export function waiting(s: Saved) {
  return s.phase !== "lobby" || (!!s.selected && s.selected !== manifest.game);
}
