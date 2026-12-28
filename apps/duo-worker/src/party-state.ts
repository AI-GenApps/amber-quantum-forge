import type { Roster } from "@repo/duo-protocol/party";
import { random } from "./http";
import { project, type Round } from "./table";

type Pending = { id: string; hash: string; code: string; waiting?: boolean; until: number };
export function member(hash: string, seat: number, id = random()) {
  return { id, seat, hash, epoch: 0, ready: false, ack: false, until: Date.now() + 30000, ice: 0 };
}
export interface State {
  table?: Round;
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
  s.phase = phase;
  s.suggestion = null;
  if (s.members.length !== 2 && s.selected !== "snakes-ladders" && s.selected !== "poker")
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
    reset(s);
  }
  if (s.deadline && s.deadline <= now) reset(s);
  return true;
}
export function rosterFor(s: State, you: string): Roster {
  const { phase, expires, inviteUntil, revision, generation, limit } = s;
  const m = s.members.find((p) => p.id === you);
  return {
    ...(m && s.table && ["playing", "result"].includes(phase)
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
    pending: you === s.members[0]?.id ? s.pending.map(({ id, code }) => ({ id, code })) : [],
  };
}
