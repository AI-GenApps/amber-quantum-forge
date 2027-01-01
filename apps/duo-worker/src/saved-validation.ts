import { profile } from "@repo/duo-protocol";
import {
  isContest,
  isOpen,
  isPairGame,
  isPhoneBoard,
  isRoomTable as isTable,
  minPlayers,
} from "@repo/duo-protocol/games";
import { choice, grace, manifest } from "@repo/duo-protocol/party";
import { roomStyle } from "@repo/duo-protocol/saved-party";
import { duel, playing } from "./lineup";
import { validRound } from "./saved-round";
import type { Saved } from "./saved-state";

const id = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const positive = (n: number) => count(n) && n > 0;
const unique = (values: unknown[]) => new Set(values).size === values.length;
const game = (v: unknown) => v == null || choice.safeParse(v).success;
function people(s: Saved) {
  const { members, pending } = s;
  if (
    !Array.isArray(members) ||
    !Array.isArray(pending) ||
    members.length > s.limit ||
    pending.length > 8
  )
    return false;
  const all = [...members, ...pending];
  if (
    !unique(members.map((m) => m.displaySeat)) ||
    !unique(all.map((m) => m.id)) ||
    !unique(all.map((m) => m.hash)) ||
    !unique(all.map((m) => m.connection)) ||
    !unique(pending.map((p) => p.code))
  )
    return false;
  if (
    !all.every(
      (m) => id(m.id) && m.hash !== s.invite && id(m.hash) && profile.safeParse(m.profile).success,
    )
  )
    return false;
  if (!members.length) return !pending.length && !s.invite && !s.selected && s.phase === "lobby";
  if (members[0]?.seat !== 1 || members[0].id !== s.hostId) return false;
  for (const [i, m] of members.entries()) {
    if (
      !positive(m.displaySeat) ||
      m.displaySeat > 5 ||
      (m.customProfile !== undefined && !profile.safeParse(m.customProfile).success) ||
      (m.edits !== undefined &&
        (!Array.isArray(m.edits) || m.edits.length > 16 || !m.edits.every(id))) ||
      !positive(m.seat) ||
      m.seat > 5 ||
      m.seat <= (members[i - 1]?.seat ?? 0) ||
      !count(m.epoch) ||
      m.epoch > 2147483647 ||
      m.until !== 0 ||
      typeof m.online !== "boolean" ||
      typeof m.ready !== "boolean" ||
      typeof m.ack !== "boolean" ||
      !count(m.joinedAt) ||
      m.joinedAt < s.createdAt ||
      !Array.isArray(m.iceHistory) ||
      m.iceHistory.length > 8 ||
      m.ice !== m.iceHistory.length ||
      !m.iceHistory.every(count)
    )
      return false;
    if (m.online) {
      if (!id(m.connection) || !m.epoch || m.awaySince !== null || m.waitUntil !== null)
        return false;
    } else if (
      (m.connection !== "" && !id(m.connection)) ||
      m.awaySince === null ||
      !count(m.awaySince) ||
      m.awaySince < m.joinedAt ||
      m.ready ||
      m.ack ||
      (m.waitUntil !== null && m.waitUntil !== m.awaySince + grace)
    )
      return false;
  }
  return pending.every(
    (p) =>
      id(p.connection) &&
      typeof p.code === "string" &&
      /^\d{4}$/.test(p.code) &&
      typeof p.waiting === "boolean" &&
      count(p.requestedAt) &&
      p.requestedAt >= s.createdAt &&
      positive(p.until) &&
      p.until > p.requestedAt &&
      p.until <= p.requestedAt + 900000 &&
      (p.waiting ? p.until === p.requestedAt + 900000 : p.until === s.inviteUntil),
  );
}
function match(s: Saved) {
  const { active: a, table: t, selected, phase } = s;
  if (
    !["lobby", "starting", "playing", "paused", "result"].includes(phase) ||
    !count(s.deadline) ||
    (phase === "starting") !== !!s.deadline
  )
    return false;
  if (
    s.pausedBy !== undefined &&
    (phase !== "paused" || !s.members.some((m) => m.seat === s.pausedBy))
  )
    return false;
  if (
    s.ended !== undefined ||
    !game(selected) ||
    !game(s.suggestion) ||
    (s.afterMatchId !== null && !id(s.afterMatchId))
  )
    return false;
  if (
    s.line &&
    (!Array.isArray(s.line) ||
      !unique(s.line) ||
      !s.line.every((id) => s.members.some((m) => m.id === id)))
  )
    return false;
  if (
    s.pair &&
    (!duel(selected) ||
      !Array.isArray(s.pair) ||
      s.pair.length !== 2 ||
      !unique(s.pair) ||
      !s.pair.every((id) => s.members.some((m) => m.id === id)))
  )
    return false;
  if (duel(selected) && !s.pair && s.members.length !== 2) return false;
  if (
    s.participants &&
    (!isContest(selected) ||
      !Array.isArray(s.participants) ||
      !unique(s.participants) ||
      s.participants.length < minPlayers(selected ?? "") ||
      (selected === "ludo" && s.participants.length > 4) ||
      playing(s).length !== s.participants.length)
  )
    return false;
  if (t && isContest(selected) && !("contest" in t)) return false;
  if (phase === "lobby") return a === null && t === undefined && s.afterMatchId === null;
  if (!selected || s.members.length < 2 || !s.generation || isTable(selected) !== (t !== undefined))
    return false;
  const seats = playing(s).map((m) => m.seat);
  // A finished open match may be short of people already waiting to play the next one.
  const dealt =
    phase === "result" && isOpen(selected) ? seats.filter((n) => t?.seats.includes(n)) : seats;
  if (t !== undefined && (t.game !== selected || !validRound(t, dealt, phase === "result")))
    return false;
  if (phase === "result") return a === null && selected === s.lastGame && id(s.afterMatchId);
  if (
    !a ||
    a.game !== selected ||
    a.generation !== s.generation ||
    !id(a.matchId) ||
    a.rulesVersion !== 1 ||
    a.authorityEpoch !== s.authorityEpoch ||
    typeof a.started !== "boolean" ||
    !count(a.startedAt) ||
    a.startedAt < s.createdAt ||
    (phase === "starting" && s.deadline <= a.startedAt) ||
    (a.game !== manifest.game && !isPhoneBoard(a.game) && a.progress !== 0) ||
    (!a.started && (a.progress !== 0 || Object.keys(a.votes).length !== 0)) ||
    !count(a.progress)
  )
    return false;
  if (
    a.started
      ? s.lastGame !== selected || s.lastPlayedAt === null || a.startedAt > s.lastPlayedAt
      : selected !== manifest.game || phase === "playing"
  )
    return false;
  if (!t && isPairGame(selected) && (phase === "starting" || a.matchId !== s.afterMatchId))
    return false;
  if (t && phase === "paused") return false;
  if (
    !Array.isArray(a.playerIds) ||
    a.playerIds.length !== seats.length ||
    !unique(a.playerIds) ||
    !a.seatToId ||
    typeof a.seatToId !== "object" ||
    Array.isArray(a.seatToId) ||
    Object.keys(a.seatToId).length !== seats.length ||
    !playing(s).every((m) => a.seatToId[m.seat] === m.id) ||
    !(t?.seats ?? seats).every((seat, i) => a.seatToId[seat] === a.playerIds[i])
  )
    return false;
  return (
    !!a.votes &&
    typeof a.votes === "object" &&
    !Array.isArray(a.votes) &&
    Object.entries(a.votes).every(
      ([member, move]) =>
        (selected === manifest.game || isPhoneBoard(selected)) &&
        a.playerIds.includes(member) &&
        positive(move) &&
        move >= a.progress,
    )
  );
}
export function supported(s: Saved) {
  try {
    return (
      s?.schema === 2 &&
      s.codec === 1 &&
      (!s.style || roomStyle.safeParse(s.style).success) &&
      count(s.createdAt) &&
      positive(s.nextOrdinal) &&
      positive(s.sequence) &&
      positive(s.authorityEpoch) &&
      id(s.hostId) &&
      s.ownerId === s.hostId &&
      positive(s.revision) &&
      s.revision <= 2147483647 &&
      count(s.generation) &&
      s.generation <= 2147483647 &&
      count(s.limit) &&
      s.limit >= 2 &&
      s.limit <= 5 &&
      count(s.inviteUntil) &&
      (s.inviteUntil ? id(s.invite) && s.inviteUntil > s.createdAt : s.invite === "") &&
      (s.lastPlayedAt === null
        ? s.lastGame === null
        : count(s.lastPlayedAt) &&
          s.lastPlayedAt >= s.createdAt &&
          choice.safeParse(s.lastGame).success) &&
      count(s.expires) &&
      s.expires === (s.lastPlayedAt ?? s.createdAt) + 7776000000 &&
      people(s) &&
      match(s)
    );
  } catch {
    return false;
  }
}
