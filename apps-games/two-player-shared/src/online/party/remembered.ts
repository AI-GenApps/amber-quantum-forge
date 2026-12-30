import { type Choice, type SavedCommand, savedCommand } from "@repo/duo-protocol/party";

const roomScope =
  import.meta.env.VITE_DUO_MOBILE === "true" ? import.meta.env.VITE_DUO_ORIGIN + ":" : "";

const prefix = roomScope + "duo.saved.v1.";
const pending = roomScope + "duo.finish.v1.";
const recent = roomScope + "duo.recent.v1";
const id = /^[a-f0-9]{64}$/;
export type RoomKey = {
  room: string;
  secret: string;
  member: string;
  joining?: string;
  requested?: number;
  exiting?: "leaveRoom" | "deleteRoom";
};
function storage(tab: boolean) {
  try {
    return tab ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}
function read(store: Storage | null, key: string) {
  try {
    return JSON.parse(store?.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function names(store: Storage | null, start: string) {
  const keys: string[] = [];
  try {
    if (store)
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k?.startsWith(start)) keys.push(k);
      }
  } catch {
    return [];
  }
  return keys;
}
function order(store: Storage | null): string[] {
  const list = read(store, recent);
  return Array.isArray(list) ? list.filter((v) => typeof v === "string" && id.test(v)) : [];
}
function write(store: Storage | null, room: string, value: string, member: string) {
  if (!store) return false;
  try {
    store.setItem(prefix + room + "." + member, value);
  } catch {
    return false;
  }
  try {
    const primary = read(store, prefix + room);
    if (!primary || primary.member === member) store.setItem(prefix + room, value);
    store.setItem(recent, JSON.stringify([room, ...order(store).filter((r) => r !== room)]));
  } catch {
    return true;
  }
  return true;
}
export function remember({ room, secret, member, joining, requested, exiting }: RoomKey) {
  if (![room, secret, member].every((v) => id.test(v))) return false;
  const value = JSON.stringify({ secret, member, joining, requested, exiting });
  const durable = write(storage(false), room, value, member);
  if (!durable) write(storage(true), room, value, member);
  else
    try {
      const tab = storage(true);
      tab?.removeItem(prefix + room + "." + member);
      if (read(tab, prefix + room)?.member === member) tab?.removeItem(prefix + room);
    } catch {
      return true;
    }
  return durable;
}
function localKey(room: string, secret: string) {
  const store = storage(false);
  return names(store, prefix + room + ".").some((k) => read(store, k)?.secret === secret);
}
export function storeSeat(key: RoomKey) {
  const { room, member, secret } = key;
  const durable = remember(key);
  if (!durable && (localKey(room, secret) || recall(room, member)?.secret !== secret)) return null;
  for (const k of seats(room)) {
    if (k.secret === secret && k.joining !== undefined && k.member !== member)
      forgetRoom(room, k.member);
  }
  return durable;
}
export function seats(room: string) {
  const keys = new Map<string, RoomKey>();
  if (!id.test(room)) return [];

  for (const store of [storage(true), storage(false)]) {
    for (const k of [prefix + room, ...names(store, prefix + room + ".")]) {
      const v = read(store, k);
      if (
        typeof v?.member === "string" &&
        id.test(v.member) &&
        typeof v.secret === "string" &&
        id.test(v.secret)
      )
        if (!keys.has(v.member))
          keys.set(v.member, {
            room,
            member: v.member,
            secret: v.secret,
            ...(Number.isSafeInteger(v.requested) ? { requested: v.requested } : {}),
            ...(v.exiting === "leaveRoom" || v.exiting === "deleteRoom"
              ? { exiting: v.exiting }
              : {}),
            ...(typeof v.joining === "string" &&
            (v.joining === "" || v.joining === "pending" || id.test(v.joining))
              ? { joining: v.joining }
              : {}),
          });
    }
  }
  return [...keys.values()];
}
export function recall(room: string, member?: string) {
  return seats(room).find((k) => !member || k.member === member) ?? null;
}
export function rooms(includePending = false) {
  const keys = new Set<string>();
  pruneReports();
  for (const store of [storage(true), storage(false)]) {
    for (const room of order(store)) keys.add(room);
    for (const name of names(store, prefix))
      keys.add(name.slice(prefix.length, prefix.length + 64));
  }
  return Array.from(keys)
    .flatMap(seats)
    .filter((k) => includePending || k.joining === undefined);
}
export function forgetRoom(room: string, member: string) {
  for (const store of [storage(true), storage(false)]) {
    try {
      store?.removeItem(prefix + room + "." + member);
      if (read(store, prefix + room)?.member === member) store?.removeItem(prefix + room);
      if (names(store, prefix + room + ".").length) continue;
      store?.setItem(recent, JSON.stringify(order(store).filter((r) => r !== room)));
    } catch {
      if (recall(room, member)) return false;
    }
  }
  const store = storage(false);
  for (const k of names(store, pending + room + "." + member + ".")) remove(k);
  return true;
}
type Finish = Extract<SavedCommand, { type: "finish" }>;
type Report = { finish: Finish; until: number; retained?: boolean };
function remove(k: string) {
  try {
    localStorage.removeItem(k);
  } catch {
    return false;
  }
  return true;
}
function hasSeat(k: string) {
  const [room, member] = k.slice(pending.length).split(".");
  return !!room && !!member && !!recall(room, member);
}
function pruneReports(start = pending) {
  const store = storage(false);
  const reports: Report[] = [];
  for (const k of names(store, start)) {
    const item = read(store, k);
    const finish = savedCommand.safeParse(item?.finish).data;
    if (
      finish?.type === "finish" &&
      k.endsWith("." + finish.matchId) &&
      Number.isSafeInteger(item.until) &&
      (item.retained === true || item.until > Date.now() || hasSeat(k))
    )
      reports.push({ finish, until: item.until, retained: item.retained === true });
    else remove(k);
  }
  return reports.sort((a, b) => a.until - b.until);
}
export class Outbox {
  private reports: Report[] = [];
  private key = "";
  private nextAttempt = 0;
  private recoverable = false;
  private attempts = new Map<string, { time: number; delay: number }>();
  private volatile = new Set<string>();
  get outstanding() {
    return this.reports.length > 0;
  }
  has(id: string) {
    return this.reports.some((r) => r.finish.matchId === id);
  }
  absent(id: string) {
    if (!this.key || this.has(id)) return false;
    try {
      return localStorage.getItem(this.key + id) === null;
    } catch {
      return false;
    }
  }
  get latest() {
    return this.reports.at(-1)?.finish.matchId;
  }
  get unsaved() {
    return !!this.volatile.size;
  }
  open(room: string, member: string, admitted = false) {
    const key = pending + room + "." + member + ".";
    if (key === this.key) return;
    this.key = key;
    this.attempts.clear();
    this.volatile.clear();
    this.nextAttempt = 0;
    this.recoverable = admitted || hasSeat(key);
    this.reports = pruneReports(key).slice(this.recoverable ? 0 : -16);
  }
  queue(matchId: string, game: Choice, winnerId: string | null, feed?: unknown) {
    if (this.reports.some((r) => r.finish.matchId === matchId)) return;
    const report: Report = {
      finish: { type: "finish", game, matchId, winnerId, feed },
      until: Date.now() + 86400000,
      retained: this.recoverable,
    };
    this.reports.push(report);
    if (!this.recoverable && this.reports.length > 16) this.ack(this.reports[0]!.finish.matchId);
    this.volatile.add(matchId);
    this.persist(report);
  }
  private persist(report: Report) {
    if (this.recoverable && this.reports.length - this.volatile.size >= 64) return;
    const { matchId } = report.finish;
    try {
      localStorage.setItem(this.key + matchId, JSON.stringify(report));
      this.volatile.delete(matchId);
      if (!this.recoverable)
        for (const old of pruneReports(this.key).slice(0, -16))
          remove(this.key + old.finish.matchId);
    } catch {
      this.volatile.add(matchId);
    }
  }
  ack(matchId: string) {
    this.volatile.delete(matchId);
    this.attempts.delete(matchId);
    this.reports = this.reports.filter((r) => r.finish.matchId !== matchId);
    if (this.key) remove(this.key + matchId);
    const next = this.reports.find((r) => this.volatile.has(r.finish.matchId));
    if (next) this.persist(next);
  }
  defer(matchId: string) {
    this.attempts.set(matchId, { time: Date.now() + 60000, delay: 30000 });
  }
  flush(send: (f: Finish) => void, fresh = false, current?: string | null) {
    const now = Date.now();
    if (!this.reports.length || (!fresh && now < this.nextAttempt)) return;
    if (!this.recoverable)
      for (const r of this.reports) if (r.until <= now) this.ack(r.finish.matchId);
    const report =
      this.reports.find(
        (r) => r.finish.matchId === current && (this.attempts.get(current)?.time ?? 0) <= now,
      ) ??
      [...this.reports].reverse().find((r) => !this.attempts.has(r.finish.matchId)) ??
      [...this.reports]
        .sort(
          (a, b) =>
            (this.attempts.get(a.finish.matchId)?.time ?? 0) -
            (this.attempts.get(b.finish.matchId)?.time ?? 0),
        )
        .find((r) => (this.attempts.get(r.finish.matchId)?.time ?? 0) <= now);
    if (!report) return;
    this.nextAttempt = now + (this.reports.length > 1 ? 6500 : 4000);
    const id = report.finish.matchId;
    const delay = Math.min(30000, (this.attempts.get(id)?.delay ?? 2000) * 2);
    this.attempts.set(id, { time: now + delay, delay });
    send(report.finish);
  }
}
