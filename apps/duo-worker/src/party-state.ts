import { isTable } from "@repo/duo-protocol/games";
import { grace, manifest, type Roster } from "@repo/duo-protocol/party";
import { random } from "./http";
import { project, type Round, start } from "./table";

type Pending = Roster["pending"][number] & { hash: string; waiting?: boolean; until: number };
export function member(hash: string, seat: number, id = random()) {
  return {
    id,
    seat,
    hash,
    epoch: 0,
    ready: false,
    ack: false,
    until: Date.now() + grace,
    ice: 0,
    iceHistory: [] as number[],
  };
}
export interface State {
  table?: Round;
  pausedBy?: number;
  ended?: true;
  members: ReturnType<typeof member>[];
  pending: Pending[];
  selected?: Roster["selected"];
  suggestion?: Roster["suggestion"];
  phase: Roster["phase"];
  expires: number;
  invite: string;
  inviteUntil: number;
  revision: number;
  generation: number;
  deadline: number;
  limit: number;
}
export function reset(s: State, phase: State["phase"] = "lobby") {
  if (phase === "lobby") delete s.table;
  delete s.pausedBy;
  delete s.ended;
  s.phase = phase;
  s.suggestion = null;
  if (
    !("schema" in s) &&
    s.members.length !== 2 &&
    s.selected !== "snakes-ladders" &&
    s.selected !== "poker"
  )
    s.selected = null;
  s.revision++;
  s.deadline = 0;
  for (const m of s.members) {
    m.ready = false;
    m.ack = false;
  }
}
export function prune(s: State, now: number) {
  if (s.expires <= now || s.members.some((m) => m.seat === 1 && m.until && m.until <= now))
    return false;
  s.pending = s.pending.filter((p) => p.until > now && (p.waiting || s.inviteUntil > now));
  if (s.inviteUntil <= now) s.inviteUntil = 0;
  const kept = s.members.filter((m) => !m.until || m.until > now);
  if (kept.length !== s.members.length) {
    s.members = kept;
    endMatch(s);
  }
  if (!s.ended && isTable(s.selected)) {
    if (s.phase === "starting" && !s.table)
      s.table = start(
        s.selected,
        s.members.map((m) => m.seat),
        s.generation,
      );
    if (s.phase === "paused" && s.table && !s.pausedBy) {
      s.phase = "playing";
      s.deadline = 0;
    }
  }
  if (s.deadline && s.deadline <= now) {
    if (s.table) {
      s.phase = "playing";
      s.deadline = 0;
    } else reset(s, s.selected === manifest.game ? "paused" : "lobby");
  }
  return true;
}
export function rosterFor(s: State, you: string, lifecycle = false, profiles = false): Roster {
  const { phase, expires, inviteUntil, revision, generation, limit } = s;
  const m = s.members.find((p) => p.id === you);
  return {
    ...(lifecycle && s.pausedBy ? { pausedBy: s.pausedBy } : {}),
    ...(lifecycle && s.ended ? { ended: s.ended } : {}),
    ...(m && s.table?.seats.includes(m.seat) && (lifecycle || ["playing", "result"].includes(phase))
      ? { table: project(s.table, m.seat) }
      : {}),
    type: "roster",
    you,
    selected: s.selected ?? null,
    suggestion: s.suggestion ?? null,
    phase,
    expires,
    inviteUntil,
    revision,
    generation,
    limit,
    members: s.members.map(({ id, seat, ready, epoch, until }) => ({
      id,
      seat,
      ready,
      epoch,
      until,
      online: !until,
    })),
    pending:
      you === s.members[0]?.id
        ? s.pending.map(({ id, code, profile }) =>
            profiles && profile ? { id, code, profile } : { id, code },
          )
        : [],
  };
}

type Member = State["members"][number];
export function endMatch(s: State) {
  if (
    !s.selected ||
    (s.phase === "lobby" && (s.selected === manifest.game || s.selected === "poker"))
  ) {
    reset(s);
    return;
  }
  const game = s.selected;
  reset(s, "paused");
  s.selected = game;
  s.ended = true;
}
export function away(s: State, m: Member, now: number) {
  m.until = now + grace;
  if (s.table && s.phase === "starting") {
    s.phase = "playing";
    s.deadline = 0;
  }
  if (s.selected === manifest.game && (s.phase === "playing" || s.phase === "starting"))
    reset(s, "paused");
}
export function reconnect(s: State, m: Member) {
  if (!m.until) away(s, m, Date.now());
  m.until = 0;
  m.epoch++;
  if (m.seat === 1) for (const guest of s.members.slice(1)) guest.epoch++;
}
export function allowIce(m: Member, now: number) {
  m.iceHistory = (m.iceHistory ?? []).filter((at) => at > now - 60000);
  if (m.iceHistory.length >= 8) return false;
  m.iceHistory.push(now);
  m.ice = m.iceHistory.length;
  return true;
}
