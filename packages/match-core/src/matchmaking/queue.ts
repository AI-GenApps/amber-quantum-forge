import type { QueueKey } from "../types";
import type { MatchTicket } from "./types";

/**
 * Builds a canonical queue key from named parameters. Keys are sorted, so
 * `{ rated: true, tc: "5+0" }` and `{ tc: "5+0", rated: true }` agree.
 */
export function queueKey(
  gameId: string,
  params: Readonly<Record<string, string | number | boolean>> = {},
): QueueKey {
  const parts = Object.keys(params)
    .sort()
    .map((name) => `${name}=${String(params[name])}`);
  return [gameId, ...parts].join("|");
}

/** Oldest first; ties broken by id so the order is total and deterministic. */
export function byAge(a: MatchTicket, b: MatchTicket): number {
  if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Splits tickets by queue, each queue sorted oldest first. Input is not mutated. */
export function groupTickets(tickets: readonly MatchTicket[]): Map<QueueKey, MatchTicket[]> {
  const groups = new Map<QueueKey, MatchTicket[]>();
  for (const ticket of tickets) {
    const bucket = groups.get(ticket.queue);
    if (bucket) bucket.push(ticket);
    else groups.set(ticket.queue, [ticket]);
  }
  groups.forEach((bucket) => {
    bucket.sort(byAge);
  });
  return groups;
}
