import { byAge } from "./queue";
import type { MatchTicket, RatingWindowPolicy } from "./types";
import { ratingsCompatible } from "./window";

export interface PickResult {
  /** Full groups, each ordered oldest ticket first. */
  groups: MatchTicket[][];
  /** Tickets that found no group yet, oldest first. */
  unmatched: MatchTicket[];
}

/**
 * Forms groups of `groupSize` from one queue's tickets. The oldest waiting
 * ticket anchors a group and pulls in the oldest tickets compatible with it;
 * if it cannot fill a group yet it is left waiting and the next one anchors.
 * A subject is never grouped with itself, and tickets of other queues are
 * ignored (callers pass one `groupTickets` bucket). Rating compatibility is
 * checked between a candidate and the anchor only, not between every pair of
 * members, so rated groups larger than 2 can hold members outside each
 * other's window. Use `groupSize` > 2 only with an unrated policy.
 */
export function pickGroups(
  tickets: readonly MatchTicket[],
  groupSize: number,
  policy: RatingWindowPolicy,
  nowMs: number,
): PickResult {
  if (!Number.isInteger(groupSize) || groupSize < 2) {
    throw new RangeError(`groupSize must be an integer >= 2, got ${groupSize}`);
  }
  const ordered = [...tickets].sort(byAge);
  const used = new Set<string>();
  const groups: MatchTicket[][] = [];
  for (const anchor of ordered) {
    if (used.has(anchor.id)) continue;
    const group = [anchor];
    const subjects = new Set([anchor.subject]);
    for (const candidate of ordered) {
      if (group.length === groupSize) break;
      if (candidate === anchor || used.has(candidate.id)) continue;
      if (candidate.queue !== anchor.queue || subjects.has(candidate.subject)) continue;
      if (!ratingsCompatible(anchor, candidate, policy, nowMs)) continue;
      group.push(candidate);
      subjects.add(candidate.subject);
    }
    if (group.length === groupSize) {
      for (const member of group) used.add(member.id);
      groups.push(group);
    }
  }
  return { groups, unmatched: ordered.filter((ticket) => !used.has(ticket.id)) };
}

export interface PairResult {
  pairs: [MatchTicket, MatchTicket][];
  unmatched: MatchTicket[];
}

/** `pickGroups` for two-player games. */
export function pickPairs(
  tickets: readonly MatchTicket[],
  policy: RatingWindowPolicy,
  nowMs: number,
): PairResult {
  const { groups, unmatched } = pickGroups(tickets, 2, policy, nowMs);
  const pairs = groups.map((group) => [group[0], group[1]] as [MatchTicket, MatchTicket]);
  return { pairs, unmatched };
}
