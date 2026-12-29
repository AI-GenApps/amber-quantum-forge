import { type Choice, choice, type LobbyData, lobbyData } from "@repo/duo-protocol/party";
import { clearResume, summary } from "./access";
import { forgetRoom, type RoomKey, storeSeat } from "./remembered";
export type Entry = {
  key: RoomKey;
  openAs?: string;
  data?: LobbyData;
  unfinished?: Choice | null;
  turn?: number | null;
  status: "loading" | "offline" | "gone" | "ready";
};
export const pageSize = 6;
const cache = new Map<string, { until: number; promise: Promise<Omit<Entry, "key">> }>();
let backoff = 0;
const requests: number[] = [];
async function fetchRoom(key: RoomKey, passive: boolean): Promise<Omit<Entry, "key">> {
  try {
    const response = await summary(key.room, key.secret);
    if (response.status === 410 || response.status === 403) {
      if (
        passive &&
        response.status === 403 &&
        key.requested &&
        Date.now() - key.requested < 120000
      )
        return { status: "offline" };
      if (key.joining !== undefined || key.exiting) {
        forgetRoom(key.room, key.member);
        clearResume(key.room, key.secret);
      }
      return { status: "gone" };
    }
    if (response.status === 429) backoff = Date.now() + 60000;
    if (response.status === 202) return { status: "offline" };
    if (!response.ok) return { status: "offline" };
    const body = await response.json();
    const data = lobbyData.parse(body.standings);
    const unfinished = choice.nullable().parse(body.unfinished);
    let openAs: string | undefined;
    if (key.joining !== undefined && data.players.some((p) => p.id === body.you)) {
      const admitted = { room: key.room, secret: key.secret, member: body.you };
      if (storeSeat(admitted) === null) openAs = key.member;
      key.member = body.you;
      delete key.joining;
    }
    if (
      body.you !== key.member ||
      !data.players.some((p) => p.id === key.member) ||
      (body.turn !== null && (!unfinished || !data.players.some((p) => p.seat === body.turn)))
    )
      return { status: "offline" };
    return { data, unfinished, turn: body.turn, status: "ready", ...(openAs ? { openAs } : {}) };
  } catch {
    return { status: "offline" };
  }
}
export async function lookup(key: RoomKey, passive = false): Promise<Entry> {
  const now = Date.now();
  for (const [id, value] of cache) if (value.until <= now) cache.delete(id);
  const id = key.room + "." + key.member;
  const hit = cache.get(id);
  if (hit) return { key, ...(await hit.promise) };
  while (requests.length && requests[0]! <= now - 60000) requests.shift();
  if (now < backoff || requests.length >= 48) return { key, status: "offline" };
  requests.push(now);
  const promise = fetchRoom(key, passive);
  cache.set(id, { promise, until: now + 15000 });
  const entry = await promise;
  if (entry.status === "offline") cache.delete(id);
  return { key, ...entry };
}
export function invalidate(room: string, member: string) {
  cache.delete(room + "." + member);
}
