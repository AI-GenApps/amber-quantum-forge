import type { Profile } from "@repo/duo-protocol";
import { type Choice, grace } from "@repo/duo-protocol/party";
import { savedRoster } from "@repo/duo-protocol/saved-party";
import { random } from "./http";
import { duel, lineup, order, playing, publicScore } from "./lineup";
import { member, reset, rosterFor, type State } from "./party-state";
import type { Permit } from "./saved-exit";
import { project, promoteSeat } from "./table";
import type { Finished } from "./tv-games";
import { screen } from "./tv-view";
export const day = 86400000;
type Member = State["members"][number] & {
  displaySeat: number;
  customProfile?: Profile;
  edits?: string[];
  joinedAt: number;
  awaitingRoster?: boolean;
  establishAt?: number;
  onlineSince?: number;
  temporary?: boolean;
  exit?: Permit;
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
  started: boolean;
  rulesVersion: 1;
  authorityEpoch: number;
  playerIds: string[];
  seatToId: Record<number, string>;
  change?: { requestId: string; from: string; declined: boolean };
  blueStarts?: boolean;
  lastCell?: number | undefined;
  feed?: { value: import("@repo/duo-protocol/tv").PublicFeed; next: number; pending?: number };
  progress: number;
  votes: Record<string, number>;
};
export interface Saved extends State {
  sketch?: { used: string[]; games: number };
  quizUsed?: string[];
  /** Word ids this room has played, oldest first, and matches started. */
  words?: Partial<Record<"impostor" | "charades", { used: string[]; games: number }>>;
  tv?: { hash: string; id: string; by: string };
  finished?: Finished;
  style?: import("@repo/duo-protocol/saved-party").RoomStyle;
  line?: string[];
  pair?: string[];
  participants?: string[];
  schema: 2;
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
  quarantine?: { active: Active | null; table?: State["table"] };
  afterMatchId: string | null;
  members: Member[];
  pending: (State["pending"][number] & {
    profile: Profile;
    connection: string;
    requestedAt: number;
    temporary?: boolean;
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
    displaySeat: seat,
    joinedAt: now,
    profile,
    online: !!connection,
    onlineSince: now,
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
    schema: 2,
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
export { supported } from "./saved-validation";
export function played(s: Saved, now: number) {
  s.lastPlayedAt = now;
  s.expires = now + 90 * day;
}
export function clearGame(s: Saved) {
  delete s.pair;
  delete s.participants;
  s.active = null;
  s.afterMatchId = null;
  s.selected = null;
  reset(s);
}
function qualified(m: Member, now: number) {
  return (
    m.online &&
    !m.temporary &&
    m.establishAt &&
    now >= Math.max(m.establishAt, (m.onlineSince ?? m.joinedAt) + 15000)
  );
}
export function disconnect(s: Saved, m: Member, now: number) {
  if (!m.online) return;
  if (qualified(m, now)) delete m.awaitingRoster;
  m.online = false;
  delete m.establishAt;
  m.awaySince = now;
  m.waitUntil = now + grace;
  m.ready = false;
  m.ack = false;
  if (s.active?.playerIds.includes(m.id) && !s.table && s.phase !== "paused") reset(s, "paused");
}
export function admit(s: Saved, m: Member, connection: string, profile: Profile, now: number) {
  if (m.online) disconnect(s, m, now);
  m.online = true;
  m.onlineSince = now;
  m.connection = connection;
  m.profile = m.customProfile ?? profile;
  m.awaySince = m.waitUntil = null;
  m.epoch++;
  if (m === playing(s)[0]) for (const guest of playing(s)) if (guest !== m) guest.epoch++;
}
export function successor(s: Saved, leaving = s.ownerId) {
  if (leaving !== s.ownerId) return;
  return s.members
    .filter(
      (m) => m.id !== s.ownerId && !m.temporary && (!m.awaitingRoster || qualified(m, Date.now())),
    )
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))[0];
}
export function depart(s: Saved, id: string) {
  if (s.tv?.by === id) delete s.tv;
  s.members = s.members.filter((m) => m.id !== id);
  s.line = order(s);
  const watching = (s.pair ?? s.participants)?.includes(id) === false;
  if (!watching) clearGame(s);
  s.invite = "";
  s.inviteUntil = 0;
  s.pending = [];
  if (id !== s.ownerId || !s.members.length) return;
  const next = successor(s);
  if (!next) throw Error("Missing successor");
  s.ownerId = s.hostId = next.id;
  s.authorityEpoch++;
  if (watching) {
    if (s.active) {
      s.active.authorityEpoch = s.authorityEpoch;
      if (s.active.seatToId[next.seat]) {
        delete s.active.seatToId[next.seat];
        s.active.seatToId[1] = next.id;
      }
    }
    if (s.table) promoteSeat(s.table, next.seat);
    if (s.pausedBy === next.seat) s.pausedBy = 1;
  }
  next.seat = 1;
  s.members.sort((a, b) => a.seat - b.seat);
  if (!watching) for (const m of s.members) m.epoch++;
}
export function pruneSaved(s: Saved, now: number, connected: (connection: string) => boolean) {
  let changed = false;
  for (const m of s.members) {
    if (m.online && !connected(m.connection)) {
      disconnect(s, m, now);
      changed = true;
    }
    if (qualified(m, now)) {
      delete m.awaitingRoster;
      delete m.establishAt;
      changed = true;
    }
    if (m.waitUntil !== null && m.waitUntil <= now) {
      m.waitUntil = null;
      if (s.active?.playerIds.includes(m.id) && !s.table) clearGame(s);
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
      s.table && "contest" in s.table ? (s.table.autoAt ?? 0) : 0,
      s.active?.feed?.pending ?? 0,
      s.deadline,
      s.inviteUntil,
      cleanup,
      ...auth,
      ...s.pending.map((p) => p.until),
      ...s.members.map((m) => m.establishAt ?? 0),
      ...s.members.map((m) => m.waitUntil ?? 0),
    ].filter(Boolean),
  );
}
export function projection(s: Saved, you: string, final?: State["table"]) {
  const seat = s.members.find((m) => m.id === you)?.seat;
  const base = rosterFor(s, you, true, true);
  return savedRoster.parse({
    ...base,
    participants: s.participants,
    table:
      !base.table && s.participants && s.table && "contest" in s.table && seat
        ? project(s.table)
        : base.table,
    tv: s.tv ? { id: s.tv.id, canDisconnect: you === s.ownerId || you === s.tv.by } : undefined,
    screen:
      s.pair && !s.pair.includes(you)
        ? screen(s.table)
        : final && seat && !final.seats.includes(seat)
          ? screen(final)
          : undefined,
    finalTable: final && seat && final.seats.includes(seat) ? project(final, seat) : undefined,
    lineup:
      (s.members.length > 2 || s.pair) && (!s.selected || duel(s.selected))
        ? { ...lineup(s), turn: s.table?.turn ?? null, scores: publicScore(s.table) }
        : undefined,
    coordinated: true,
    sequence: s.sequence,
    ownerId: s.ownerId,
    successorId: successor(s, you)?.id ?? null,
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
